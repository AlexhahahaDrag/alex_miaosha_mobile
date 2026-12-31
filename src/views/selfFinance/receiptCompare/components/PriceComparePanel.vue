<template>
	<div class="compare-panel">
		<van-search
			v-model="keyword"
			placeholder="搜索品牌 / 商品名 / 规格"
			data-testid="receipt-compare-search"
			@search="loadProducts"
			@clear="loadProducts"
		/>

		<div class="quick-section">
			<div class="section-title">常买 / 最近搜索</div>
			<div
				v-if="!products.length"
				class="empty-hint"
			>
				暂无已归一商品，请先在小票详情中归一商品
			</div>
			<div class="quick-tags">
				<button
					v-for="product in products"
					:key="product.id"
					type="button"
					class="quick-tag"
					:data-testid="`receipt-product-tag-${product.id}`"
					@click="selectProduct(product)"
				>
					{{ [product.brand, product.name, product.spec].filter(Boolean).join(' ') }}
				</button>
			</div>
		</div>

		<template v-if="selectedProduct">
			<div class="section-title">
				{{ [selectedProduct.brand, selectedProduct.name, selectedProduct.spec].filter(Boolean).join(' ') }}
			</div>

			<div
				v-if="bestPriceList.length"
				class="best-card"
				data-testid="receipt-best-price"
			>
				<span class="best-label">当前最低</span>
				<span class="best-market">{{ bestPriceList[0].marketName }}</span>
				<span class="best-price">{{ formatMoney(bestPriceList[0].minPrice) }}</span>
			</div>

			<div class="chart-card">
				<div class="chart-title">多超市价格走势（空心点为价签）</div>
				<svg
					viewBox="0 0 340 180"
					class="trend-svg"
					data-testid="receipt-price-trend-svg"
				>
					<polyline
						v-for="series in geometry"
						:key="`poly-${series.marketName}`"
						:points="polylinePoints(series.purchasedPoints)"
						fill="none"
						:stroke="series.color"
						stroke-width="2.5"
						stroke-linejoin="round"
						:data-testid="`receipt-trend-line-${series.marketName}`"
					/>
					<circle
						v-for="(g, idx) in purchasedCircles"
						:key="`p-${idx}`"
						:cx="g.x"
						:cy="g.y"
						r="4"
						:fill="g.color"
						data-testid="receipt-trend-purchased-dot"
					/>
					<circle
						v-for="(g, idx) in tagCircles"
						:key="`t-${idx}`"
						:cx="g.x"
						:cy="g.y"
						r="4"
						fill="#ffffff"
						:stroke="g.color"
						stroke-width="2"
						data-testid="receipt-trend-tag-dot"
					/>
				</svg>
				<div class="legend">
					<span
						v-for="series in geometry"
						:key="`legend-${series.marketName}`"
						class="legend-item"
					>
						<i :style="{ backgroundColor: series.color }" />
						{{ series.marketName }}
					</span>
				</div>
			</div>

			<div class="section-title">逐次价格明细</div>
			<div
				v-for="(point, index) in sortedHistory"
				:key="`${point.receiptId || ''}-${point.purchaseTime || ''}-${index}`"
				class="history-row"
				:data-testid="`receipt-price-history-${index}`"
			>
				<div>
					<div class="history-market">{{ point.marketName }}</div>
					<div class="history-time">{{ formatTime(point.purchaseTime, dataTimeFormat) }}</div>
				</div>
				<div
					class="history-price"
					:class="{ lowest: isLowest(point), tag: point.isPurchased === 0 }"
				>
					{{ formatMoney(point.unitPrice) }}
					<span v-if="isLowest(point)">↓</span>
					<span v-if="point.isPurchased === 0">（价签）</span>
				</div>
			</div>
		</template>
	</div>
</template>

<script setup lang="ts">
import { showFailToast } from 'vant';
import { formatTime, dataTimeFormat } from '@/utils/dayjs';
import { triggerHaptic } from '@/utils/haptics';
import type { BestPriceData, PriceTrendPointData, ProductData } from '@/views/selfFinance/receiptCompare/config';
import { getBestPrice, getPriceTrend, searchProducts } from '@/views/selfFinance/receiptCompare/api';
import {
	buildTrendGeometry,
	formatMoney,
	groupTrendByMarket,
	toAmountNumber,
	type TrendPointGeometry,
} from '@/views/selfFinance/receiptCompare/utils/receiptUtils';

const keyword = ref<string>('');
const products = ref<ProductData[]>([]);
const selectedProduct = ref<ProductData | null>(null);
const trendPoints = ref<PriceTrendPointData[]>([]);
const bestPriceList = ref<BestPriceData[]>([]);

const geometry = computed(() => buildTrendGeometry(groupTrendByMarket(trendPoints.value)));

const purchasedCircles = computed(() =>
	geometry.value.flatMap((series) => series.purchasedPoints.map((g) => ({ ...g, color: series.color }))),
);

const tagCircles = computed(() =>
	geometry.value.flatMap((series) => series.tagPoints.map((g) => ({ ...g, color: series.color }))),
);

const sortedHistory = computed(() =>
	[...trendPoints.value].sort((a, b) => String(b.purchaseTime || '').localeCompare(String(a.purchaseTime || ''))),
);

const minUnitPrice = computed(() => {
	const prices = trendPoints.value
		.filter((p) => p.isPurchased !== 0)
		.map((p) => toAmountNumber(p.unitPrice))
		.filter((p) => p > 0);
	return prices.length ? Math.min(...prices) : null;
});

const isLowest = (point: PriceTrendPointData): boolean =>
	point.isPurchased !== 0 && minUnitPrice.value !== null && toAmountNumber(point.unitPrice) === minUnitPrice.value;

const polylinePoints = (points: TrendPointGeometry[]): string =>
	points.map((g) => `${g.x.toFixed(1)},${g.y.toFixed(1)}`).join(' ');

const loadProducts = async () => {
	const { code, data, message } = await searchProducts(keyword.value || undefined);
	if (String(code) === '200') {
		products.value = data || [];
	} else {
		showFailToast(message || '商品搜索失败');
	}
};

const selectProduct = async (product: ProductData) => {
	if (!product.id) return;
	selectedProduct.value = product;
	triggerHaptic('selection');
	try {
		const [trendResp, bestResp] = await Promise.all([
			getPriceTrend(String(product.id)),
			getBestPrice(String(product.id)),
		]);
		trendPoints.value = String(trendResp.code) === '200' ? trendResp.data || [] : [];
		bestPriceList.value = String(bestResp.code) === '200' ? bestResp.data || [] : [];
	} catch (error: unknown) {
		showFailToast((error as Error)?.message || '价格走势加载失败');
	}
};

onMounted(() => {
	void loadProducts();
});
</script>

<style lang="less" scoped>
.compare-panel {
	padding-bottom: 20px;
}

.quick-section {
	padding: 0 14px;
}

.section-title {
	font-size: 14px;
	font-weight: 700;
	color: #1f2937;
	margin: 12px 2px 8px;
}

.empty-hint {
	font-size: 12px;
	color: #9ca3af;
	padding: 8px 0;
}

.quick-tags {
	display: flex;
	flex-wrap: wrap;
	gap: 8px;
}

.quick-tag {
	border: none;
	border-radius: 14px;
	background: #ffffff;
	color: #4f46e5;
	font-size: 12px;
	font-weight: 600;
	padding: 7px 12px;
}

.best-card {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 0 14px;
	padding: 12px 14px;
	border-radius: 14px;
	background: #dcfce7;
	color: #15803d;
}

.best-label {
	font-size: 11px;
	font-weight: 700;
	background: #15803d;
	color: #ffffff;
	border-radius: 8px;
	padding: 2px 6px;
}

.best-market {
	flex: 1;
	font-size: 13px;
	font-weight: 600;
}

.best-price {
	font-size: 18px;
	font-weight: 800;
	font-variant-numeric: tabular-nums;
}

.chart-card {
	margin: 0 14px;
	padding: 12px;
	background: #ffffff;
	border-radius: 16px;
}

.chart-title {
	font-size: 12px;
	color: #6b7280;
	margin-bottom: 6px;
}

.trend-svg {
	width: 100%;
	height: 180px;
}

.legend {
	display: flex;
	flex-wrap: wrap;
	gap: 10px;
	margin-top: 6px;
}

.legend-item {
	display: inline-flex;
	align-items: center;
	gap: 5px;
	font-size: 11px;
	color: #4b5563;

	i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
	}
}

.history-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin: 0 14px 8px;
	padding: 10px 12px;
	background: #ffffff;
	border-radius: 12px;
}

.history-market {
	font-size: 13px;
	font-weight: 600;
	color: #1f2937;
}

.history-time {
	font-size: 11px;
	color: #9ca3af;
	margin-top: 3px;
}

.history-price {
	font-size: 15px;
	font-weight: 700;
	color: #1f2937;
	font-variant-numeric: tabular-nums;

	&.lowest {
		color: #15803d;
	}

	&.tag {
		color: #6b7280;
		font-weight: 600;
	}
}
</style>
