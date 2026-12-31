import {
	CHECK_STATUS_BADGE,
	PRICE_TAG_BADGE,
	UNMATCHED_BADGE,
	type PriceTrendPointData,
	type ReceiptFilterKey,
	type ReceiptInfoData,
	type ReceiptQueryData,
} from '@/views/selfFinance/receiptCompare/config';

const MARKET_COLORS = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

export function toAmountNumber(value?: number | string | null): number {
	if (value === null || value === undefined || value === '') return 0;
	const num = Number(value);
	return Number.isFinite(num) ? num : 0;
}

export function formatMoney(value?: number | string | null): string {
	return `¥${toAmountNumber(value).toFixed(2)}`;
}

export function formatSignedMoney(value?: number | string | null): string {
	const num = toAmountNumber(value);
	return `${num >= 0 ? '+' : '-'}${Math.abs(num).toFixed(2)}`;
}

export interface StatusBadge {
	text: string;
	color: string;
	bg: string;
}

/** 徽章拆成 checkStatus + receiptType + 待归一三个维度，优先级与后端状态机一致。 */
export function deriveStatusBadge(receipt: ReceiptInfoData, hasUnmatchedItem = false): StatusBadge {
	if (receipt.checkStatus === 'PENDING') return CHECK_STATUS_BADGE.PENDING;
	if (receipt.checkStatus === 'DIFF') return CHECK_STATUS_BADGE.DIFF;
	if (receipt.receiptType === 'PRICE_TAG') return PRICE_TAG_BADGE;
	if (hasUnmatchedItem) return UNMATCHED_BADGE;
	return CHECK_STATUS_BADGE.OK;
}

export function calcUnitPrice(amount?: number | string, quantity?: number | string): number {
	const qty = toAmountNumber(quantity);
	if (qty <= 0) return 0;
	const price = toAmountNumber(amount) / qty;
	return Math.round(price * 10000) / 10000;
}

export interface MarketTrendSeries {
	marketName: string;
	color: string;
	points: PriceTrendPointData[];
}

/** 后端返回扁平点列；按超市分组独立连线，价签点空心且不跨超市串线。 */
export function groupTrendByMarket(points: PriceTrendPointData[]): MarketTrendSeries[] {
	const buckets = new Map<string, PriceTrendPointData[]>();
	(points || []).forEach((point) => {
		const market = point.marketName || '未绑定超市';
		const list = buckets.get(market) || [];
		list.push(point);
		buckets.set(market, list);
	});
	return Array.from(buckets.entries())
		.map(([marketName, seriesPoints]) => ({
			marketName,
			color: MARKET_COLORS[0],
			points: [...seriesPoints].sort((a, b) =>
				String(a.purchaseTime || '').localeCompare(String(b.purchaseTime || '')),
			),
		}))
		.sort((a, b) => {
			const ta = String(a.points[0]?.purchaseTime || '');
			const tb = String(b.points[0]?.purchaseTime || '');
			return ta.localeCompare(tb) || a.marketName.localeCompare(b.marketName);
		})
		.map((series, index) => ({
			...series,
			color: MARKET_COLORS[index % MARKET_COLORS.length],
		}));
}

export interface TrendPointGeometry {
	x: number;
	y: number;
	isPurchased: boolean;
	point: PriceTrendPointData;
}

export interface TrendSeriesGeometry {
	marketName: string;
	color: string;
	purchasedPoints: TrendPointGeometry[];
	tagPoints: TrendPointGeometry[];
}

const parseTrendTime = (value?: string): number => {
	if (!value) return 0;
	const normalized = value.includes('T') ? value : value.replace(' ', 'T');
	const ts = Date.parse(normalized);
	return Number.isNaN(ts) ? 0 : ts;
};

/** 按超市独立坐标绘制；已购买点实线相连，价签点仅作空心散点，绝不跨超市串线。 */
export function buildTrendGeometry(
	series: MarketTrendSeries[],
	width = 340,
	height = 180,
	padding = 18,
): TrendSeriesGeometry[] {
	const all = series.flatMap((s) => s.points);
	if (!all.length) return [];
	const prices = all.map((p) => toAmountNumber(p.unitPrice));
	const minPrice = Math.min(...prices);
	const maxPrice = Math.max(...prices);
	const timestamps = all.map((p) => parseTrendTime(p.purchaseTime));
	const minTime = Math.min(...timestamps);
	const maxTime = Math.max(...timestamps);

	return series.map((s) => {
		const geometries: TrendPointGeometry[] = s.points.map((point) => {
			const ratio =
				maxTime > minTime ? (parseTrendTime(point.purchaseTime) - minTime) / (maxTime - minTime) : 0.5;
			const price = toAmountNumber(point.unitPrice);
			const priceRatio = maxPrice > minPrice ? (price - minPrice) / (maxPrice - minPrice) : 0.5;
			return {
				x: padding + ratio * (width - padding * 2),
				y: height - padding - priceRatio * (height - padding * 2),
				isPurchased: point.isPurchased !== 0,
				point,
			};
		});
		return {
			marketName: s.marketName,
			color: s.color,
			purchasedPoints: geometries.filter((g) => g.isPurchased),
			tagPoints: geometries.filter((g) => !g.isPurchased),
		};
	});
}

export function buildReceiptFilterQuery(
	filter: ReceiptFilterKey,
	monthStart: string,
	monthEnd: string,
): ReceiptQueryData {
	switch (filter) {
		case 'pending':
			return { pendingOnly: true };
		case 'priceTag':
			return { receiptType: 'PRICE_TAG' };
		case 'month':
			return { startTime: monthStart, endTime: monthEnd };
		default:
			return {};
	}
}
