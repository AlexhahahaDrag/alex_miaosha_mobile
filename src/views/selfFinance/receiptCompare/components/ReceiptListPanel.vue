<template>
	<div class="receipt-list-panel">
		<div class="filter-row">
			<button
				v-for="filter in RECEIPT_FILTERS"
				:key="filter.key"
				type="button"
				class="filter-pill"
				:class="{ active: activeFilter === filter.key }"
				:data-testid="`receipt-filter-${filter.key}`"
				@click="switchFilter(filter.key)"
			>
				{{ filter.label }}
				<span
					v-if="filter.key === 'pending' && summary.pendingReceiptCount > 0"
					class="filter-count"
				>
					{{ summary.pendingReceiptCount }}
				</span>
			</button>
		</div>

		<van-pull-refresh
			v-model="refreshing"
			@refresh="reload"
		>
			<div
				v-if="loading && !list.length"
				class="skeleton-wrap"
			>
				<van-skeleton :row="3" />
			</div>
			<div
				v-else-if="!list.length"
				class="empty-hint"
				data-testid="receipt-list-empty"
			>
				暂无符合条件的小票
			</div>
			<div
				v-for="item in list"
				:key="item.id"
				class="receipt-card"
				:data-testid="`receipt-card-${item.id}`"
				@click="emit('open-detail', String(item.id))"
			>
				<div class="receipt-card-top">
					<span class="receipt-market">{{ item.marketName || '未绑定超市' }}</span>
					<span class="receipt-pay">{{ formatMoney(item.payAmount) }}</span>
				</div>
				<div class="receipt-card-sub">
					<span>{{ formatTime(item.purchaseTime, dataTimeFormat) }}</span>
					<span v-if="Number(item.orderDiscount) > 0"> 整单优惠 {{ formatMoney(item.orderDiscount) }} </span>
				</div>
				<div class="receipt-card-bottom">
					<span
						class="status-chip"
						:style="{ color: badgeOf(item).color, backgroundColor: badgeOf(item).bg }"
					>
						{{ badgeOf(item).text }}
					</span>
					<span class="pay-hint">
						{{ payHint(item) }}
					</span>
				</div>
			</div>

			<button
				v-if="list.length && list.length < total"
				type="button"
				class="load-more"
				:disabled="loading"
				data-testid="receipt-load-more"
				@click="loadMore"
			>
				{{ loading ? '加载中…' : '加载更多' }}
			</button>
		</van-pull-refresh>
	</div>
</template>

<script setup lang="ts">
import { showFailToast } from 'vant';
import { formatTime, dataTimeFormat, getMonthRange } from '@/utils/dayjs';
import { triggerHaptic } from '@/utils/haptics';
import {
	RECEIPT_FILTERS,
	RECEIPT_TYPE_LABEL,
	type MarketCardData,
	type ReceiptFilterKey,
	type ReceiptInfoData,
	type ReceiptPendingSummaryData,
} from '@/views/selfFinance/receiptCompare/config';
import { getReceiptPage } from '@/views/selfFinance/receiptCompare/api';
import {
	buildReceiptFilterQuery,
	deriveStatusBadge,
	formatMoney,
} from '@/views/selfFinance/receiptCompare/utils/receiptUtils';

interface Props {
	cards: MarketCardData[];
	summary: ReceiptPendingSummaryData;
}

const props = defineProps<Props>();
const emit = defineEmits<{
	(e: 'open-detail', receiptId: string): void;
}>();

const activeFilter = ref<ReceiptFilterKey>('all');
const list = ref<ReceiptInfoData[]>([]);
const total = ref<number>(0);
const pageNum = ref<number>(1);
const loading = ref<boolean>(false);
const refreshing = ref<boolean>(false);

const monthRange = getMonthRange(0);
const monthStart = `${monthRange[0]} 00:00:00`;
const monthEnd = `${monthRange[1]} 23:59:59`;

const badgeOf = (item: ReceiptInfoData) => deriveStatusBadge(item);

const payHint = (item: ReceiptInfoData): string => {
	if (item.receiptType === 'PRICE_TAG') return '仅记价';
	const card = props.cards.find((candidate) => String(candidate.id) === String(item.marketCardId));
	if (card && card.hasCard === 1) {
		return `卡余额 ${formatMoney(card.currentBalance)}`;
	}
	if (item.payWay === 'CASH' || card?.hasCard === 0) return '现金支付';
	return RECEIPT_TYPE_LABEL[item.receiptType || ''] || '现金支付';
};

const fetchPage = async (reset: boolean) => {
	if (reset) {
		pageNum.value = 1;
		list.value = [];
	}
	loading.value = true;
	try {
		const query = buildReceiptFilterQuery(activeFilter.value, monthStart, monthEnd);
		const { code, data, message } = await getReceiptPage(query, pageNum.value, 15);
		if (String(code) === '200') {
			const records = data?.records || [];
			list.value = reset ? records : [...list.value, ...records];
			total.value = Number(data?.total || 0);
		} else {
			showFailToast(message || '小票列表查询失败');
		}
	} catch (error: unknown) {
		showFailToast((error as Error)?.message || '小票列表查询失败');
	} finally {
		loading.value = false;
		refreshing.value = false;
	}
};

const reload = () => {
	refreshing.value = true;
	void fetchPage(true);
};

const loadMore = () => {
	if (loading.value) return;
	pageNum.value += 1;
	void fetchPage(false);
};

const switchFilter = (key: ReceiptFilterKey) => {
	activeFilter.value = key;
	triggerHaptic('selection');
	void fetchPage(true);
};

defineExpose({ reload, switchFilter });

onMounted(() => {
	void fetchPage(true);
});
</script>

<style lang="less" scoped>
.receipt-list-panel {
	padding: 12px 14px 20px;
}

.filter-row {
	display: flex;
	gap: 8px;
	margin-bottom: 12px;
	overflow-x: auto;
}

.filter-pill {
	flex: none;
	height: 32px;
	padding: 0 14px;
	border: none;
	border-radius: 16px;
	background: #ffffff;
	color: #4b5563;
	font-size: 13px;
	font-weight: 600;
	white-space: nowrap;

	&.active {
		background: linear-gradient(135deg, #4f46e5, #6366f1);
		color: #ffffff;
	}
}

.filter-count {
	margin-left: 4px;
	font-size: 11px;
	background: #fef3c7;
	color: #b45309;
	border-radius: 8px;
	padding: 1px 5px;
}

.skeleton-wrap {
	padding: 12px;
	background: #ffffff;
	border-radius: 12px;
}

.empty-hint {
	text-align: center;
	font-size: 13px;
	color: #9ca3af;
	padding: 28px 0;
}

.receipt-card {
	background: #ffffff;
	border-radius: 16px;
	padding: 14px;
	margin-bottom: 10px;
}

.receipt-card-top {
	display: flex;
	justify-content: space-between;
	align-items: baseline;
	gap: 10px;
}

.receipt-market {
	font-size: 15px;
	font-weight: 700;
	color: #1f2937;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.receipt-pay {
	font-size: 19px;
	font-weight: 800;
	color: #1f2937;
	font-variant-numeric: tabular-nums;
}

.receipt-card-sub {
	display: flex;
	justify-content: space-between;
	font-size: 11px;
	color: #9ca3af;
	margin-top: 6px;
}

.receipt-card-bottom {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-top: 10px;
}

.status-chip {
	font-size: 11px;
	font-weight: 600;
	padding: 3px 8px;
	border-radius: 8px;
}

.pay-hint {
	font-size: 12px;
	color: #6b7280;
	font-variant-numeric: tabular-nums;
}

.load-more {
	width: 100%;
	height: 36px;
	border: none;
	border-radius: 10px;
	background: #ffffff;
	color: #4f46e5;
	font-size: 13px;
	font-weight: 600;
}
</style>
