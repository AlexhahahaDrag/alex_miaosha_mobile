<template>
	<div class="receipt-compare-page">
		<div class="tab-content">
			<receipt-upload-panel
				v-if="activeTab === 'upload'"
				:cards="cards"
				:recent-receipts="recentReceipts"
				:summary="summary"
				@uploaded="handleUploaded"
				@duplicate="openDetail"
				@open-pending="openPending"
				@open-receipt="openDetail"
			/>

			<receipt-list-panel
				v-else-if="activeTab === 'receipts'"
				ref="receiptListRef"
				:cards="cards"
				:summary="summary"
				@open-detail="openDetail"
			/>

			<price-compare-panel v-else-if="activeTab === 'compare'" />

			<market-card-panel
				v-else-if="activeTab === 'cards'"
				ref="cardPanelRef"
				:cards="cards"
				@changed="handleChanged"
			/>
		</div>

		<van-tabbar
			v-model="activeTab"
			:fixed="false"
			:border="false"
			class="receipt-tabbar"
			data-testid="receipt-tabbar"
		>
			<van-tabbar-item
				name="upload"
				icon="camera"
				data-testid="receipt-tab-upload"
			>
				录入
			</van-tabbar-item>
			<van-tabbar-item
				name="receipts"
				icon="bill"
				:badge="summary.pendingReceiptCount || undefined"
				data-testid="receipt-tab-receipts"
			>
				小票
			</van-tabbar-item>
			<van-tabbar-item
				name="compare"
				icon="chart-trending-o"
				data-testid="receipt-tab-compare"
			>
				比价
			</van-tabbar-item>
			<van-tabbar-item
				name="cards"
				icon="credit-pay"
				data-testid="receipt-tab-cards"
			>
				购物卡
			</van-tabbar-item>
		</van-tabbar>

		<receipt-detail-popup
			v-model:visible="detailVisible"
			:receipt-id="detailReceiptId"
			:cards="cards"
			@changed="handleChanged"
		/>

		<monthly-stats-popup v-model:visible="statsVisible" />
	</div>
</template>

<script setup lang="ts">
import { useNavBar, type NavBarConfig } from '@/composables/useNavBar';
import { useTabBar } from '@/composables/useTabBar';
import { useTabBarStore } from '@/store/modules/tabbar';
import ReceiptUploadPanel from '@/views/selfFinance/receiptCompare/components/ReceiptUploadPanel.vue';
import ReceiptListPanel from '@/views/selfFinance/receiptCompare/components/ReceiptListPanel.vue';
import PriceComparePanel from '@/views/selfFinance/receiptCompare/components/PriceComparePanel.vue';
import MarketCardPanel from '@/views/selfFinance/receiptCompare/components/MarketCardPanel.vue';
import ReceiptDetailPopup from '@/views/selfFinance/receiptCompare/components/ReceiptDetailPopup.vue';
import MonthlyStatsPopup from '@/views/selfFinance/receiptCompare/components/MonthlyStatsPopup.vue';
import { getMarketCards, getPendingSummary, getReceiptPage } from '@/views/selfFinance/receiptCompare/api';
import type {
	MarketCardData,
	ReceiptDetailData,
	ReceiptInfoData,
	ReceiptPendingSummaryData,
	ReceiptTabKey,
} from '@/views/selfFinance/receiptCompare/config';

const info = ref<Pick<NavBarConfig, 'title' | 'rightButton' | 'leftPath'>>({
	title: '小票比价',
	rightButton: '',
	leftPath: '/dashboard',
});

const { setNavBar } = useNavBar(info);
const { setTabBarVisible } = useTabBar();
const tabBarStore = useTabBarStore();

const activeTab = ref<ReceiptTabKey>('upload');
const cards = ref<MarketCardData[]>([]);
const recentReceipts = ref<ReceiptInfoData[]>([]);
const summary = ref<ReceiptPendingSummaryData>({
	diffCount: 0,
	pendingCount: 0,
	unmatchedItemCount: 0,
	pendingReceiptCount: 0,
});
const detailVisible = ref<boolean>(false);
const detailReceiptId = ref<string>('');
const statsVisible = ref<boolean>(false);
const receiptListRef = ref<InstanceType<typeof ReceiptListPanel> | null>(null);
const cardPanelRef = ref<InstanceType<typeof MarketCardPanel> | null>(null);

const previousTabBarVisible = ref<boolean>(false);

const handleNavRight = () => {
	if (activeTab.value === 'cards') {
		cardPanelRef.value?.openCreate();
	} else {
		statsVisible.value = true;
	}
};

watch(
	info,
	() => {
		setNavBar({ ...info.value, onRightClick: handleNavRight });
	},
	{ deep: true, flush: 'post' },
);

watch(activeTab, (tab) => {
	info.value.rightButton = tab === 'cards' ? '+ 新建' : tab === 'receipts' ? '统计' : '';
});

const loadSummary = async () => {
	const { code, data } = await getPendingSummary();
	if (String(code) === '200' && data) {
		summary.value = data;
	}
};

const loadCards = async () => {
	const { code, data } = await getMarketCards();
	if (String(code) === '200') {
		cards.value = data || [];
	}
};

const loadRecent = async () => {
	const { code, data } = await getReceiptPage({}, 1, 3);
	if (String(code) === '200') {
		recentReceipts.value = data?.records || [];
	}
};

const refreshAll = async () => {
	await Promise.all([loadSummary(), loadCards(), loadRecent()]);
};

const openDetail = (receiptId: string) => {
	detailReceiptId.value = String(receiptId);
	detailVisible.value = true;
};

const openPending = () => {
	activeTab.value = 'receipts';
	receiptListRef.value?.switchFilter('pending');
};

const handleUploaded = async (detail: ReceiptDetailData) => {
	await refreshAll();
	if (detail.receipt.id) {
		openDetail(String(detail.receipt.id));
	}
};

const handleChanged = async () => {
	await refreshAll();
	receiptListRef.value?.reload();
};

onMounted(() => {
	previousTabBarVisible.value = Boolean(tabBarStore.getTabBarInfo.visible);
	setTabBarVisible(false);
	setNavBar({ ...info.value, onRightClick: handleNavRight });
	void refreshAll();
});

onUnmounted(() => {
	setTabBarVisible(previousTabBarVisible.value);
});
</script>

<style lang="less" scoped>
.receipt-compare-page {
	display: flex;
	flex-direction: column;
	height: 100%;
	background: #f5f7fa;
}

.tab-content {
	flex: 1;
	height: 0;
	overflow-y: auto;
}

.receipt-tabbar {
	flex: none;
	height: 56px;
	background: #ffffff;
	border-top: 1px solid #ebedf0;
	box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.03);

	:deep(.van-tabbar-item__text) {
		font-size: 12px;
		font-weight: 600;
	}
}
</style>
