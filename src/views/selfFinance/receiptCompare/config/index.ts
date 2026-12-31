/** 所有 ID 一律保持 string，避免 JS number 精度丢失（后端 Long → String）。 */
export interface ReceiptInfoData {
	id?: string;
	orgId?: string;
	userId?: string;
	marketCardId?: string;
	marketName?: string;
	receiptType?: string;
	purchaseTime?: string;
	totalAmount?: number | string;
	orderDiscount?: number | string;
	payAmount?: number | string;
	payWay?: string;
	payWaySource?: string;
	checkStatus?: string;
	fileInfoId?: string;
	imageUrl?: string;
	imageHash?: string;
	ocrRaw?: string;
	remark?: string;
}

export interface ReceiptItemData {
	id?: string;
	orgId?: string;
	userId?: string;
	receiptId?: string;
	productId?: string;
	productName?: string;
	rawName?: string;
	unitPrice?: number | string;
	quantity?: number | string;
	discount?: number | string;
	amount?: number | string;
	actualAmount?: number | string;
	isPurchased?: number;
}

export interface ReceiptDetailData {
	receipt: ReceiptInfoData;
	items: ReceiptItemData[];
	duplicate: boolean;
}

export interface ReceiptQueryData {
	marketCardId?: string;
	receiptType?: string;
	checkStatus?: string;
	startTime?: string;
	endTime?: string;
	keyword?: string;
	pendingOnly?: boolean;
}

export interface ReceiptUpdateData {
	marketCardId?: string;
	receiptType?: string;
	purchaseTime?: string;
	totalAmount?: number | string;
	orderDiscount?: number | string;
	payAmount?: number | string;
	payWay?: string;
	payWaySource?: string;
	remark?: string;
	items?: Array<{
		id?: string;
		productId?: string;
		rawName?: string;
		unitPrice?: number | string;
		quantity?: number | string;
		discount?: number | string;
		amount?: number | string;
		isPurchased?: number;
	}>;
}

export interface MarketCardData {
	id?: string;
	orgId?: string;
	userId?: string;
	marketName?: string;
	aliases?: string;
	hasCard?: number;
	currentBalance?: number | string;
	status?: string;
	remark?: string;
}

export interface MarketCardTxnData {
	id?: string;
	marketCardId?: string;
	txnType?: string;
	amount?: number | string;
	balanceAfter?: number | string;
	receiptId?: string;
	txnTime?: string;
	remark?: string;
}

export interface ProductData {
	id?: string;
	brand?: string;
	name?: string;
	spec?: string;
	category?: string;
	unit?: string;
	remark?: string;
}

export interface PriceTrendPointData {
	purchaseTime?: string;
	marketName?: string;
	unitPrice?: number | string;
	isPurchased?: number;
	receiptId?: string;
}

export interface BestPriceData {
	productId?: string;
	marketName?: string;
	minPrice?: number | string;
	latestPrice?: number | string;
	latestTime?: string;
}

export interface MonthlyStatData {
	month?: string;
	marketName?: string;
	totalPayAmount?: number | string;
	receiptCount?: number;
}

export interface PendingItemData {
	receiptId?: string;
	itemId?: string;
	rawName?: string;
	unitPrice?: number | string;
	receiptType?: string;
	purchaseTime?: string;
}

export interface ReceiptPendingSummaryData {
	diffCount: number;
	pendingCount: number;
	unmatchedItemCount: number;
	pendingReceiptCount: number;
}

export type ReceiptTabKey = 'upload' | 'receipts' | 'compare' | 'cards';

export type ReceiptFilterKey = 'all' | 'pending' | 'priceTag' | 'month';

export const RECEIPT_TYPE_LABEL: Record<string, string> = {
	PAPER: '纸质小票',
	ELEC: '电子小票',
	TAKEOUT: '外卖订单',
	PRICE_TAG: '价签',
};

export const CHECK_STATUS_LABEL: Record<string, string> = {
	OK: '已校验',
	DIFF: '金额异常',
	PENDING: '待绑超市',
};

export const PAY_WAY_LABEL: Record<string, string> = {
	CARD: '超市卡',
	CASH: '现金',
	OTHER: '其他',
};

export const TXN_TYPE_LABEL: Record<string, string> = {
	INIT: '初始余额',
	RECHARGE: '充值',
	CONSUME: '消费扣减',
	REVERSE: '冲正退回',
	ADJUST: '余额校正',
};

export const UPLOAD_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
	{ value: 'PAPER', label: '超市小票' },
	{ value: 'PRICE_TAG', label: '价签（未买）' },
	{ value: 'TAKEOUT', label: '外卖' },
];

export const RECEIPT_FILTERS: Array<{ key: ReceiptFilterKey; label: string }> = [
	{ key: 'all', label: '全部' },
	{ key: 'pending', label: '待处理' },
	{ key: 'priceTag', label: '价签' },
	{ key: 'month', label: '本月' },
];

/** 后端 check_status 只有 OK/DIFF/PENDING 三值；PRICE_TAG 属于 receipt_type，待归一属于明细维度。 */
export const CHECK_STATUS_BADGE: Record<string, { text: string; color: string; bg: string }> = {
	OK: { text: '已扣卡/正常', color: '#15803D', bg: '#DCFCE7' },
	DIFF: { text: '金额异常', color: '#B91C1C', bg: '#FEE2E2' },
	PENDING: { text: '待绑超市', color: '#1D4ED8', bg: '#DBEAFE' },
};

export const PRICE_TAG_BADGE = { text: '仅记价', color: '#4B5563', bg: '#F3F4F6' };

export const UNMATCHED_BADGE = { text: '待归一', color: '#B45309', bg: '#FEF3C7' };

/** 与后端 ReceiptConstants.MAX_IMAGE_BYTES 对齐，前端仅做前置校验。 */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const UPLOAD_ACCEPT = 'image/jpeg,image/png,image/webp';
