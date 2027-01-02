<template>
	<div class="finance-manager-page">
		<!-- 顶部搜索与时间快捷栏 -->
		<section class="page-search">
			<div class="search-shell">
				<form
					action="/"
					class="search-shell__form"
				>
					<van-search
						v-model="searchInfo.bigTypeCode"
						placeholder="搜索账单或备注"
						shape="round"
						background="transparent"
						class="search-bar"
						@search="onSearch"
						@clear="onCancel"
					/>
				</form>
				<button
					type="button"
					:class="['search-shell__filter-btn', { 'is-active': activeFilterTags.length > 0 }]"
					aria-label="筛选"
					:aria-pressed="activeFilterTags.length > 0"
					@click="onToggleFilterPanel"
				>
					<van-icon name="filter-o" />
					<span
						v-if="activeFilterTags.length > 0"
						class="search-shell__filter-dot"
						aria-hidden="true"
					></span>
				</button>
				<button
					type="button"
					class="search-shell__ai-btn"
					data-testid="mobile-btn-index-ai-ledger"
					@click="onNavigateToAiLedger"
				>
					<van-icon
						name="edit"
						class="search-shell__ai-icon"
					/>
					<span>AI 记账</span>
				</button>
			</div>

			<div class="quick-time-bar">
				<div
					ref="timeTrayRef"
					class="quick-time-bar__tray"
				>
					<div
						ref="timeTrackRef"
						class="quick-time-bar__track"
					>
						<span
							v-show="sliderState.ready"
							:class="[
								'quick-time-bar__thumb',
								{
									'is-moving-right': sliderState.direction === 'right',
									'is-moving-left': sliderState.direction === 'left',
									'is-no-transition': !sliderState.animated,
								},
							]"
							:style="{
								left: `${sliderState.left}px`,
								right: `${sliderState.right}px`,
							}"
							aria-hidden="true"
						></span>
						<button
							v-for="item in quickTimeOptions"
							:key="item.value"
							:ref="(el) => setTimeBtnRef(item.value, el)"
							type="button"
							:class="['quick-time-chip', { 'quick-time-chip--active': activeTimePreset === item.value }]"
							@click="onSelectQuickTime(item.value)"
						>
							{{ item.label }}
						</button>
						<button
							v-if="activeTimePreset === 'custom'"
							:ref="(el) => setTimeBtnRef('custom', el)"
							type="button"
							class="quick-time-chip quick-time-chip--active"
							@click="onSelectQuickTime('custom')"
						>
							{{ getTimePresetLabel('custom') }}
						</button>
					</div>
				</div>
			</div>

			<div
				v-if="activeFilterTags.length"
				class="active-tags"
			>
				<van-tag
					v-for="tag in activeFilterTags"
					:key="tag.key"
					plain
					round
					type="primary"
					class="active-tags__item"
				>
					{{ tag.label }}
				</van-tag>
				<button
					type="button"
					class="active-tags__clear"
					@click="onResetFilters"
				>
					清空
				</button>
			</div>
		</section>

		<!-- 高级筛选侧滑抽屉 -->
		<common-filter-panel
			:show="showFilterPanel"
			:sections="filterSections"
			:model-value="searchInfo"
			:active-map="{ time: activeTimePreset }"
			@select="handleFilterSelect"
			@reset="onResetFilters"
			@submit="onApplyFilters"
		/>

		<!-- 下拉刷新与列表流容器 -->
		<common-pull-refresh
			id="finance-manager-scroll"
			ref="pullRefresh"
			v-model="isRefresh"
			class="refresh-info"
			@refresh="onRefreshData"
		>
			<!-- ① 独立拆解的本月零花钱卡片子组件 -->
			<pocket-money-card
				:loading="budgetLoading || (loading && !dataSource.length)"
				:budget-status="budgetStatus"
				:can-edit-budget="canEditBudget"
				:has-view-permission="hasPermission(['finance:financeManager:budget:view', 'finance:financeManager:budget:edit'])"
				@drill-down="drillDownBudgetMonth"
				@open-manage="onOpenBudgetManage"
			/>

			<!-- 账单列表与骨架屏 -->
			<common-list
				id="finance-manager-list"
				v-model="loading"
				:loading="loading"
				:refreshing="isRefresh"
				:finished="finished"
				:is-empty="!groupedDataSource.length"
				empty-text="没有找到符合条件的账单"
				@load="onLoadMore"
			>
				<template #skeleton>
					<div
						v-for="groupIndex in 2"
						:key="groupIndex"
						class="skeleton-group"
						data-testid="finance-list-skeleton"
					>
						<div class="skeleton-date-header">
							<div class="shimmer-bar sk-w-88 sk-h-14"></div>
							<div class="shimmer-bar sk-w-96 sk-h-12"></div>
						</div>
						<div class="skeleton-group-card">
							<div
								v-for="itemIndex in 3"
								:key="itemIndex"
								class="skeleton-row"
							>
								<div class="shimmer-bar sk-icon"></div>
								<div class="skeleton-row__main">
									<div class="shimmer-bar sk-w-96 sk-h-14"></div>
									<div class="shimmer-bar sk-w-132 sk-h-11 sk-mt-6"></div>
								</div>
								<div class="skeleton-row__side">
									<div class="shimmer-bar sk-w-68 sk-h-14"></div>
									<div class="shimmer-bar sk-w-48 sk-h-11 sk-mt-6"></div>
								</div>
							</div>
						</div>
					</div>
				</template>

				<div class="card-list">
					<section
						v-for="group in groupedDataSource"
						:key="group.date"
						class="date-group"
					>
						<header class="date-group__header">
							<div class="date-group__title">
								<span class="date-group__date-text">{{ formatHeaderDate(group.date) }}</span>
								<span class="date-group__weekday">{{ getWeekdayLabel(group.date) }}</span>
							</div>
							<div class="date-group__summary">
								<span
									v-if="Number(group.expense) > 0"
									class="summary-expense"
								>支出 {{ formatCurrency(group.expense) }}</span>
								<span
									v-if="Number(group.income) > 0"
									class="summary-income"
								>收入 {{ formatCurrency(group.income) }}</span>
							</div>
						</header>

						<div class="date-group__body">
							<div class="date-group__card">
								<transition-group name="list">
									<finance-card
										v-for="(item, itemIndex) in group.items"
										:key="item.id"
										:item="item"
										:is-last="itemIndex === group.items.length - 1"
										@click="handleCardClick"
										@delete="onDeleteFinance"
									/>
								</transition-group>
							</div>
						</div>
					</section>
				</div>
			</common-list>
		</common-pull-refresh>

		<!-- 自定义日期范围选择器 -->
		<van-calendar
			v-model:show="showCustomDatePicker"
			type="range"
			color="#4f6af6"
			:max-date="new Date()"
			@confirm="onConfirmCustomDate"
		/>

		<van-back-top
			target="#finance-manager-scroll"
			:bottom="100"
			class="finance-back-top"
		/>
	</div>
</template>

<script setup lang="ts">
import { showConfirmDialog, showFailToast, showSuccessToast } from 'vant';
import FinanceCard from '@/views/selfFinance/financeManager/components/FinanceCard.vue';
import PocketMoneyCard from '@/views/selfFinance/financeManager/components/PocketMoneyCard.vue';
import {
	formatCurrency,
	type FinanceManagerData,
	type FinanceBudgetStatusVo,
} from '@/views/selfFinance/financeManager/config';
import { useFinanceFilter } from '@/views/selfFinance/financeManager/composables/useFinanceFilter';
import { useNavBar } from '@/composables/useNavBar';
import { useTabBar } from '@/composables/useTabBar';
import { usePermission } from '@/composables/usePermission';
import type { PageInfo } from '@/views/common/config';
import { deleteFinanceManager, getFinanceMangerPage, getBudgetStatus } from '@/views/selfFinance/financeManager/api';
import { formatHeaderDate, formatDate, formatMonth, formatDayjs } from '@/utils/dayjs';
import { getRoutePathByName } from '@/utils/router';
import { useDashboardStore } from '@/store/modules/dashboard/dashboard';
import { triggerHaptic } from '@/utils/haptics';

interface GroupedFinanceRecords {
	date: string;
	items: FinanceManagerData[];
	expense: number;
	income: number;
}

const router = useRouter();
const route = useRoute();
const dashboardStore = useDashboardStore();
const { hasPermission } = usePermission();
const { pagination, resetPagination, setTotal, nextPage } = usePagination();

const loading = ref<boolean>(true);
const dataSource = ref<FinanceManagerData[]>([]);
const finished = ref<boolean>(false);
const isRefresh = ref<boolean>(false);
const fetchingPage = ref<boolean>(false);
const budgetStatus = ref<FinanceBudgetStatusVo | null>(null);

const currentMonthStr = computed(() => formatMonth());
const canEditBudget = computed(() => hasPermission('finance:financeManager:budget:edit'));
const canAddFinance = computed(() => hasPermission('finance:financeManager:add'));

const onNavigateToAiLedger = async () => {
	triggerHaptic('light');
	const path = getRoutePathByName(router, 'financeAiLedger', '/selfFinance/financeManager/financeAiLedger');
	await router.push({ path });
};

// 挂载筛选组合式函数
const {
	searchInfo,
	quickTimeOptions,
	activeTimePreset,
	showCustomDatePicker,
	showFilterPanel,
	filterSections,
	activeFilterTags,
	fetchCategories,
	fetchUsers,
	onToggleFilterPanel,
	onSelectQuickTime,
	onConfirmCustomDate,
	handleFilterSelect,
	onResetFilters,
	onApplyFilters,
	getTimePresetLabel,
	getTimeBoundary,
} = useFinanceFilter(async () => {
	await onSearch();
});

const getDetailRoutePath = (): string =>
	getRoutePathByName(router, 'financeManagerDetail', '/selfFinance/financeManager/financeManagerDetail');

const getBudgetRoutePath = (): string =>
	getRoutePathByName(router, 'financeBudgetManage', '/selfFinance/financeManager/budgetManage');

const getDetailRoute = (id?: string) => ({
	path: getDetailRoutePath(),
	query: { id },
});

useNavBar({
	title: (route?.meta?.title as string) || '财务信息',
	rightIcon: canAddFinance.value ? 'plus' : '',
	leftPath: '/',
	visible: true,
	onRightClick: async () => {
		if (canAddFinance.value) {
			await router.push({ path: getDetailRoutePath() });
		}
	},
});

useTabBar({
	visible: true,
	data: [
		{ name: 'dashboard', title: '首页', icon: 'homepage' },
		{ name: 'financeManager', title: '账单流水', icon: 'finance' },
		{ name: 'financeAnalysis', title: '收支分析', icon: 'financeAnalysis' },
		{ name: 'myself', title: '我的', icon: 'user' },
	],
	active: 1,
});

const onOpenBudgetManage = async () => {
	triggerHaptic('medium');
	await router.push({ path: getBudgetRoutePath() });
};

const drillDownBudgetMonth = () => {
	triggerHaptic('medium');
	onSelectQuickTime('month');
	showSuccessToast('已联动筛选本月明细');
};

const budgetLoading = ref<boolean>(false);

const loadBudgetStatus = async () => {
	budgetLoading.value = true;
	try {
		const { code, data } = await getBudgetStatus(currentMonthStr.value, searchInfo.value.belongTo);
		if (code === '200' && data) {
			budgetStatus.value = data;
		}
	} catch {
		// 离线或加载异常时静默降级，不阻断主流水
	} finally {
		budgetLoading.value = false;
	}
};

const resetData = () => {
	dataSource.value = [];
	finished.value = false;
	resetPagination();
};

const getFinancePage = async (param: FinanceManagerData, cur: PageInfo) => {
	fetchingPage.value = true;
	if (!isRefresh.value) {
		loading.value = true;
	}

	const query = { ...param };
	if (!query.fromSource) {
		delete query.fromSource;
	}
	if (!query.incomeAndExpenses) {
		delete query.incomeAndExpenses;
	}
	if (!query.bigTypeCode) {
		delete query.bigTypeCode;
	}
	if (!query.belongTo) {
		delete query.belongTo;
	}

	const boundary = getTimeBoundary();
	if (boundary) {
		query.infoDateStart = boundary.start.format('YYYY-MM-DD');
		query.infoDateEnd = boundary.end.format('YYYY-MM-DD');
	} else {
		delete query.infoDateStart;
		delete query.infoDateEnd;
	}

	try {
		const { code, data, message } = await getFinanceMangerPage(query, cur?.current || 1, cur?.pageSize || 10);

		if (code === '200') {
			if (cur?.current === 1) {
				dataSource.value = data?.records || [];
			} else {
				dataSource.value = [...dataSource.value, ...(data?.records || [])];
			}
			setTotal(data?.total || 0);
			finished.value = !data?.records?.length || (pagination.total || 0) <= dataSource.value.length;
			return;
		}

		showFailToast(message || '查询账单失败');
	} finally {
		fetchingPage.value = false;
		loading.value = false;
		isRefresh.value = false;
	}
};

const onSearch = async () => {
	resetData();
	await getFinancePage(searchInfo.value, pagination);
};

const onCancel = async () => {
	searchInfo.value.bigTypeCode = '';
	await onSearch();
};

const onRefreshData = async () => {
	resetPagination();
	await Promise.all([getFinancePage(searchInfo.value, pagination), loadBudgetStatus()]);
};

const onLoadMore = async () => {
	if (isRefresh.value || finished.value || fetchingPage.value) {
		return;
	}
	if (dataSource.value.length > 0) {
		nextPage();
	}
	await getFinancePage(searchInfo.value, pagination);
};

const onDeleteFinance = async (id?: string) => {
	if (!id) {
		return;
	}
	try {
		await showConfirmDialog({
			title: '确认删除该笔账单？',
			message: '删除后将无法恢复',
			confirmButtonText: '删除',
			confirmButtonColor: '#e11d48',
			cancelButtonText: '取消',
		});
	} catch {
		return;
	}
	const { code, message } = await deleteFinanceManager(`${id}`);
	if (code === '200') {
		triggerHaptic('success');
		dashboardStore.updateSaveTime('财务信息');
		await onRefreshData();
		showSuccessToast(message || '删除成功');
		return;
	}
	triggerHaptic('error');
	showFailToast(message || '删除失败，请联系管理员');
};

const handleCardClick = async (item: FinanceManagerData) => {
	triggerHaptic('light');
	await router.push(getDetailRoute(item.id));
};

const filteredRecords = computed(() => {
	const keyword = searchInfo.value.bigTypeCode?.trim().toLowerCase();
	return dataSource.value.filter((item) => {
		if (!keyword) {
			return true;
		}
		const searchTargets = [
			item.name,
			item.description,
			item.typeName,
			item.typeCode,
			item.belongToName,
			item.fromSourceName,
		]
			.filter(Boolean)
			.join(' ')
			.toLowerCase();

		return searchTargets.includes(keyword);
	});
});

const isTransferRecord = (item: FinanceManagerData): boolean => {
	const name = item.name?.trim() || '';
	const desc = item.description?.trim() || '';
	const typeCode = item.typeCode?.trim() || '';
	const typeName = item.typeName?.trim() || '';
	const isTransferType = typeCode === '转账' || typeName === '转账';

	// 名称明确写了具体用途（如「纪念币」）时仍计入统计；仅排除纯「转账」记录
	if (name && name !== '转账') {
		return false;
	}
	return name === '转账' || (isTransferType && !desc);
};

const groupedDataSource = computed<GroupedFinanceRecords[]>(() => {
	const groups = new Map<string, GroupedFinanceRecords>();

	filteredRecords.value.forEach((item) => {
		if (!item.infoDate) {
			return;
		}
		const dateStr = formatDate(item.infoDate);
		const currentGroup =
			groups.get(dateStr) ||
			({
				date: dateStr,
				items: [],
				expense: 0,
				income: 0,
			} satisfies GroupedFinanceRecords);

		currentGroup.items.push(item);
		if (!isTransferRecord(item)) {
			const amount = Number(item.amount || 0);
			if (item.incomeAndExpenses === 'income') {
				currentGroup.income += amount;
			} else {
				currentGroup.expense += amount;
			}
		}

		groups.set(dateStr, currentGroup);
	});

	return Array.from(groups.values());
});

const getWeekdayLabel = (date: string) => formatDayjs(date).format('ddd').replace('.', '');

const timeTrayRef = ref<HTMLElement | null>(null);
const timeTrackRef = ref<HTMLElement | null>(null);
const timeBtnRefs = new Map<string, HTMLElement>();
const sliderState = ref<{
	ready: boolean;
	animated: boolean;
	direction: 'left' | 'right' | '';
	left: number;
	right: number;
}>({
	ready: false,
	animated: false,
	direction: '',
	left: 0,
	right: 0,
});

const setTimeBtnRef = (key: string, el: unknown) => {
	if (el instanceof HTMLElement) {
		timeBtnRefs.set(key, el);
	} else {
		timeBtnRefs.delete(key);
	}
};

const getPresetOrder = (preset: string): number => {
	const idx = quickTimeOptions.findIndex((item) => item.value === preset);
	if (idx >= 0) {
		return idx;
	}
	return preset === 'custom' ? quickTimeOptions.length : -1;
};

const updateTimeSlider = (animate = true, prevPreset?: string) => {
	nextTick(() => {
		const track = timeTrackRef.value;
		const activeBtn = timeBtnRefs.get(activeTimePreset.value);
		if (!track || !activeBtn) {
			return;
		}
		const prevIdx = prevPreset ? getPresetOrder(prevPreset) : -1;
		const nextIdx = getPresetOrder(activeTimePreset.value);
		let direction: 'left' | 'right' | '' = '';
		if (animate && prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx) {
			direction = nextIdx > prevIdx ? 'right' : 'left';
		}

		sliderState.value = {
			ready: true,
			animated: animate && direction !== '',
			direction,
			left: activeBtn.offsetLeft,
			right: Math.max(0, track.offsetWidth - activeBtn.offsetLeft - activeBtn.offsetWidth),
		};

		// 若出现自定义选项导致横向滚动，平滑将选中项滚入可视区
		const tray = timeTrayRef.value;
		if (tray && tray.scrollWidth > tray.clientWidth) {
			activeBtn.scrollIntoView({ behavior: animate ? 'smooth' : 'auto', block: 'nearest', inline: 'nearest' });
		}
	});
};

const handleWindowResize = () => updateTimeSlider(false);

watch(activeTimePreset, (nextVal, prevVal) => {
	if (nextVal !== prevVal) {
		updateTimeSlider(true, prevVal);
	}
});

onMounted(async () => {
	updateTimeSlider(false);
	window.addEventListener('resize', handleWindowResize);
	await Promise.all([fetchCategories(), fetchUsers()]);
	if (route.query.fromSource) {
		searchInfo.value.fromSource = route.query.fromSource as string;
	}
	await onSearch();
	await loadBudgetStatus();
	updateTimeSlider(false);
});

onBeforeUnmount(() => {
	window.removeEventListener('resize', handleWindowResize);
});
</script>

<style lang="less" scoped>
.finance-manager-page {
	height: 100%;
	display: flex;
	flex-direction: column;
	overflow: hidden;
	background-color: #f6f7fb;
}

.page-search {
	position: sticky;
	top: 0;
	flex-shrink: 0;
	z-index: 20;
	padding: 12px 16px 8px;
	background: #f6f7fb;

	.search-shell {
		display: flex;
		align-items: center;
		gap: 8px;

		&__form {
			flex: 1;
		}

		.search-bar {
			padding: 0;

			:deep(.van-search__content) {
				height: 44px;
				display: flex;
				align-items: center;
				background: #ffffff;
				border: 1px solid #e7eaf0;
				border-radius: 12px;
				box-shadow: none;
			}
		}

		&__filter-btn {
			position: relative;
			width: 44px;
			height: 44px;
			padding: 0;
			border-radius: 12px;
			font-size: 18px;
			border: 1px solid #e7eaf0;
			color: #4b5563;
			background: #ffffff;
			box-shadow: none;
			display: flex;
			align-items: center;
			justify-content: center;
			cursor: pointer;
			transition:
				background-color 0.2s ease,
				color 0.2s ease,
				border-color 0.2s ease,
				transform 0.2s ease;

			&.is-active {
				color: #5b5bd6;
				background: #eef0ff;
				border-color: rgba(91, 91, 214, 0.35);
			}

			&:active {
				background: #eef0f5;
				color: #5b5bd6;
				transform: scale(0.96);
			}
		}

		&__filter-dot {
			position: absolute;
			top: 8px;
			right: 8px;
			width: 7px;
			height: 7px;
			border-radius: 50%;
			background-color: #5b5bd6;
			box-shadow: 0 0 0 2px #ffffff;
		}

		&__ai-btn {
			height: 44px;
			padding: 0 12px;
			border-radius: 12px;
			font-size: 14px;
			font-weight: 600;
			color: #5b5bd6;
			background: #eef0ff;
			border: 1px solid rgba(91, 91, 214, 0.16);
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: 4px;
			cursor: pointer;
			white-space: nowrap;
			transition:
				background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
				transform 0.2s cubic-bezier(0.4, 0, 0.2, 1);

			.search-shell__ai-icon {
				font-size: 16px;
				color: #5b5bd6;
			}

			&:active {
				transform: scale(0.96);
				background: #e2e5ff;
			}
		}
	}

	.quick-time-bar {
		margin-top: 12px;

		&__tray {
			padding: 3px;
			background: #eaedf5;
			border-radius: 12px;
			overflow-x: auto;
			scrollbar-width: none;

			&::-webkit-scrollbar {
				display: none;
			}
		}

		&__track {
			position: relative;
			display: grid;
			grid-auto-flow: column;
			grid-auto-columns: minmax(58px, 1fr);
			width: 100%;
			min-width: max-content;
			gap: 4px;
		}

		&__thumb {
			position: absolute;
			top: 0;
			bottom: 0;
			border-radius: 9px;
			background: #ffffff;
			box-shadow: 0 1px 2px rgba(17, 24, 39, 0.06);
			pointer-events: none;
			z-index: 0;
			will-change: left, right;

			// 向右切换：右边缘（前缘）先动，左边缘（后缘）延迟 80ms 跟上，形成拉伸感
			&.is-moving-right {
				transition:
					right 0.22s cubic-bezier(0.22, 1, 0.36, 1) 0ms,
					left 0.3s cubic-bezier(0.32, 0.72, 0, 1) 0.08s;
			}

			// 向左切换：左边缘（前缘）先动，右边缘（后缘）延迟 80ms 跟上
			&.is-moving-left {
				transition:
					left 0.22s cubic-bezier(0.22, 1, 0.36, 1) 0ms,
					right 0.3s cubic-bezier(0.32, 0.72, 0, 1) 0.08s;
			}

			&.is-no-transition {
				transition: none;
			}
		}

		.quick-time-chip {
			position: relative;
			z-index: 1;
			border: 0;
			background: transparent;
			color: #6b7280;
			border-radius: 9px;
			font-size: 13px;
			font-weight: 500;
			line-height: 1;
			height: 34px;
			padding: 8px 6px;
			text-align: center;
			cursor: pointer;
			white-space: nowrap;
			transition:
				color 0.22s cubic-bezier(0.4, 0, 0.2, 1),
				background-color 0.18s cubic-bezier(0.4, 0, 0.2, 1);

			&--active {
				color: #5b5bd6;
				font-weight: 600;
			}

			&:active:not(&--active) {
				background: rgba(255, 255, 255, 0.45);
			}
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.quick-time-bar__thumb {
			transition: none !important;
		}
	}

	.active-tags {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 8px;
		padding-top: 8px;
		border-top: 1px dashed #e2e8f0;

		&__item {
			font-size: 12px;
			padding: 2px 8px;
		}

		&__clear {
			border: none;
			background: transparent;
			font-size: 12px;
			font-weight: 500;
			color: #4f46e5;
			cursor: pointer;
			min-height: 32px;
			padding: 4px 8px;
		}
	}
}

.refresh-info {
	flex: 1;
	min-height: 0;

	:deep(.list-wrapper.list-wrapper) {
		padding: 0;
	}
}

.card-list {
	padding: 8px 16px calc(24px + env(safe-area-inset-bottom));

	.date-group {
		margin-bottom: 16px;

		&__header {
			display: flex;
			align-items: center;
			justify-content: space-between;
			padding: 8px 4px 8px;
		}

		&__title {
			display: flex;
			align-items: center;
			gap: 8px;
			font-size: 14px;
			font-weight: 600;
			color: #111827;
		}

		&__weekday {
			font-size: 12px;
			font-weight: 400;
			color: #6b7280;
		}

		&__summary {
			display: flex;
			align-items: center;
			gap: 12px;
			font-size: 12px;
			font-weight: 500;
			font-variant-numeric: tabular-nums;
			color: #6b7280;

			.summary-expense {
				color: #4b5563;
			}

			.summary-income {
				color: #16a34a;
			}
		}

		&__body {
			.date-group__card {
				background: #ffffff;
				border-radius: 16px;
				box-shadow: none;
				border: 1px solid #e7eaf0;
				overflow: hidden;
			}
		}
	}
}

:global(.finance-back-top) {
	--van-back-top-background: #5b5bd6;
	background-color: #5b5bd6 !important;
	box-shadow: 0 2px 8px rgba(91, 91, 214, 0.25);
}

.skeleton-group {
	padding: 8px 16px 8px;

	.skeleton-date-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 6px 4px 8px;
	}

	.skeleton-group-card {
		background: #ffffff;
		border-radius: 16px;
		border: 1px solid #e7eaf0;
		box-shadow: none;
		overflow: hidden;
	}

	.skeleton-row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 16px;

		&:not(:last-child) {
			border-bottom: 0.5px solid rgba(15, 23, 42, 0.07);
		}

		&__main {
			flex: 1;
			min-width: 0;
		}

		&__side {
			display: flex;
			flex-direction: column;
			align-items: flex-end;
			flex-shrink: 0;
		}
	}
}

.shimmer-bar {
	border-radius: 6px;
	background: #e2e8f0;
	animation: financePulse 1.4s ease-in-out infinite;
}

.sk-icon {
	width: 40px;
	height: 40px;
	border-radius: 12px;
	flex-shrink: 0;
}
.sk-w-48 {
	width: 48px;
}
.sk-w-68 {
	width: 68px;
}
.sk-w-88 {
	width: 88px;
}
.sk-w-96 {
	width: 96px;
}
.sk-w-132 {
	width: 132px;
}
.sk-h-11 {
	height: 11px;
}
.sk-h-12 {
	height: 12px;
}
.sk-h-14 {
	height: 14px;
}
.sk-mt-6 {
	margin-top: 6px;
}

@keyframes financePulse {
	0%,
	100% {
		opacity: 1;
	}
	50% {
		opacity: 0.45;
	}
}

@media (prefers-reduced-motion: reduce) {
	.shimmer-bar {
		animation: none;
		opacity: 0.7;
	}

	.page-search .search-shell__filter-btn,
	.page-search .search-shell__ai-btn,
	.page-search .quick-time-bar .quick-time-chip {
		transition: none;

		&:active {
			transform: none;
		}
	}
}
</style>
