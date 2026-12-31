<template>
	<van-popup
		:show="visible"
		position="bottom"
		round
		:style="{ height: '70vh' }"
		data-testid="receipt-monthly-stats-popup"
		@update:show="emit('update:visible', $event)"
	>
		<div class="stats-container">
			<div class="panel-header">
				<span class="panel-title">月度消费统计</span>
				<van-icon
					name="cross"
					size="20"
					@click="emit('update:visible', false)"
				/>
			</div>
			<div class="stats-body">
				<van-skeleton
					v-if="loading"
					:row="5"
				/>
				<div
					v-else-if="!rows.length"
					class="empty-hint"
				>
					暂无消费统计（不含价签）
				</div>
				<div
					v-for="(monthGroup, idx) in grouped"
					:key="monthGroup.month"
					class="month-group"
					:data-testid="`receipt-stat-month-${idx}`"
				>
					<div class="month-title">
						<span>{{ monthGroup.month }}</span>
						<span class="month-total">{{ formatMoney(monthGroup.total) }}</span>
					</div>
					<div
						v-for="row in monthGroup.rows"
						:key="`${row.month}-${row.marketName}`"
						class="stat-row"
					>
						<div class="stat-market">{{ row.marketName }}</div>
						<div class="stat-bar-wrap">
							<div
								class="stat-bar"
								:style="{ width: barWidth(row.totalPayAmount, monthGroup.maxTotal) }"
							/>
						</div>
						<div class="stat-amount">
							{{ formatMoney(row.totalPayAmount) }}
							<span class="stat-count">{{ row.receiptCount }} 笔</span>
						</div>
					</div>
				</div>
			</div>
		</div>
	</van-popup>
</template>

<script setup lang="ts">
import { showFailToast } from 'vant';
import { triggerHaptic } from '@/utils/haptics';
import type { MonthlyStatData } from '@/views/selfFinance/receiptCompare/config';
import { getMonthlyStats } from '@/views/selfFinance/receiptCompare/api';
import { formatMoney, toAmountNumber } from '@/views/selfFinance/receiptCompare/utils/receiptUtils';

interface Props {
	visible: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
	(e: 'update:visible', value: boolean): void;
}>();

const loading = ref<boolean>(false);
const rows = ref<MonthlyStatData[]>([]);

const grouped = computed(() => {
	const map = new Map<string, MonthlyStatData[]>();
	(rows.value || []).forEach((row) => {
		const month = row.month || '未知月份';
		const list = map.get(month) || [];
		list.push(row);
		map.set(month, list);
	});
	return Array.from(map.entries())
		.map(([month, items]) => ({
			month,
			rows: items,
			total: items.reduce((sum, item) => sum + toAmountNumber(item.totalPayAmount), 0),
			maxTotal: Math.max(...items.map((item) => toAmountNumber(item.totalPayAmount)), 1),
		}))
		.sort((a, b) => b.month.localeCompare(a.month));
});

const barWidth = (value?: number | string, max = 1): string =>
	`${Math.max(4, Math.round((toAmountNumber(value) / (max || 1)) * 100))}%`;

const loadStats = async () => {
	loading.value = true;
	try {
		const { code, data, message } = await getMonthlyStats();
		if (String(code) === '200') {
			rows.value = data || [];
		} else {
			showFailToast(message || '统计加载失败');
		}
	} catch (error: unknown) {
		showFailToast((error as Error)?.message || '统计加载失败');
	} finally {
		loading.value = false;
	}
};

watch(
	() => props.visible,
	(visible) => {
		if (visible) {
			triggerHaptic('light');
			void loadStats();
		}
	},
	{ immediate: true },
);
</script>

<style lang="less" scoped>
.stats-container {
	display: flex;
	flex-direction: column;
	height: 100%;
}

.panel-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 14px 16px;
	background: #ffffff;
}

.panel-title {
	font-size: 16px;
	font-weight: 700;
	color: #1f2937;
}

.stats-body {
	flex: 1;
	overflow-y: auto;
	padding: 12px 14px;
	background: #f5f7fa;
}

.empty-hint {
	text-align: center;
	font-size: 13px;
	color: #9ca3af;
	padding: 28px 0;
}

.month-group {
	background: #ffffff;
	border-radius: 14px;
	padding: 12px;
	margin-bottom: 10px;
}

.month-title {
	display: flex;
	justify-content: space-between;
	font-size: 14px;
	font-weight: 700;
	color: #1f2937;
	margin-bottom: 10px;
}

.month-total {
	color: #4f46e5;
	font-variant-numeric: tabular-nums;
}

.stat-row {
	display: flex;
	align-items: center;
	gap: 8px;
	margin-bottom: 8px;
}

.stat-market {
	width: 76px;
	font-size: 12px;
	color: #4b5563;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.stat-bar-wrap {
	flex: 1;
	height: 8px;
	background: #eef2ff;
	border-radius: 4px;
	overflow: hidden;
}

.stat-bar {
	height: 100%;
	background: linear-gradient(90deg, #4f46e5, #818cf8);
	border-radius: 4px;
}

.stat-amount {
	width: 104px;
	text-align: right;
	font-size: 12px;
	font-weight: 700;
	color: #1f2937;
	font-variant-numeric: tabular-nums;
}

.stat-count {
	display: block;
	font-size: 10px;
	font-weight: 400;
	color: #9ca3af;
}
</style>
