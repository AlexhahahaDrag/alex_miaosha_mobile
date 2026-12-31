import { getData, postData, putData, deleteData, baseService, formatUrl } from '@/views/common/api';
import { requestFile } from '@/utils/request/request';
import type { CommonPageResult, ResponseBody } from '@/types/api';
import type {
	BestPriceData,
	MarketCardData,
	MarketCardTxnData,
	MonthlyStatData,
	PendingItemData,
	PriceTrendPointData,
	ProductData,
	ReceiptDetailData,
	ReceiptInfoData,
	ReceiptPendingSummaryData,
	ReceiptQueryData,
	ReceiptUpdateData,
} from '@/views/selfFinance/receiptCompare/config';
import { normalizeReceiptIds } from '@/views/selfFinance/receiptCompare/api/normalize';

export { normalizeReceiptIds } from '@/views/selfFinance/receiptCompare/api/normalize';

const RECEIPT_API = '/receipt';
const ITEM_API = '/receipt-item';
const PRODUCT_API = '/receipt-product';
const CARD_API = '/receipt-market-card';

/** 视觉识别兜底 60s，移动端上传给 90s，避免生产 30s 全局超时提前中断。 */
const UPLOAD_TIMEOUT_MS = 90000;

async function unwrap<T>(promise: Promise<ResponseBody<T>>): Promise<ResponseBody<T>> {
	const { code, data, message } = await promise;
	return { code, data: normalizeReceiptIds(data), message } as ResponseBody<T>;
}

const apiGet = <T>(url: string, params?: Record<string, unknown>) =>
	unwrap(getData<ResponseBody<T>>(url, params));

const apiPost = <T>(url: string, params: unknown, queryParams?: Record<string, unknown>) =>
	unwrap(postData<ResponseBody<T>>(url, params, queryParams));

const apiPut = <T>(url: string, params: unknown, queryParams?: Record<string, unknown>) =>
	unwrap(putData<ResponseBody<T>>(url, params, queryParams));

const apiDelete = <T>(url: string, params?: Record<string, unknown>) =>
	unwrap(deleteData<ResponseBody<T>>(url, params));

export function uploadReceipt(formData: FormData): Promise<ResponseBody<ReceiptDetailData>> {
	const url = formatUrl(`${baseService.finance + RECEIPT_API}/upload`);
	return unwrap(
		requestFile.post<ResponseBody<ReceiptDetailData>, ResponseBody<ReceiptDetailData>, FormData>(
			url,
			formData,
			{ timeout: UPLOAD_TIMEOUT_MS },
		),
	);
}

export function getPendingSummary(): Promise<ResponseBody<ReceiptPendingSummaryData>> {
	return apiGet<ReceiptPendingSummaryData>(`${baseService.finance + RECEIPT_API}/pending-summary`);
}

export function getReceiptPage(
	query: ReceiptQueryData,
	pageNum = 1,
	pageSize = 15,
): Promise<ResponseBody<CommonPageResult<ReceiptInfoData>>> {
	return apiPost<CommonPageResult<ReceiptInfoData>>(
		`${baseService.finance + RECEIPT_API}/page`,
		query,
		{ pageNum, pageSize },
	);
}

export function getReceiptDetail(id: string): Promise<ResponseBody<ReceiptDetailData>> {
	return apiGet<ReceiptDetailData>(`${baseService.finance + RECEIPT_API}/${encodeURIComponent(id)}`);
}

export function updateReceipt(
	id: string,
	payload: ReceiptUpdateData,
): Promise<ResponseBody<ReceiptDetailData>> {
	return apiPut<ReceiptDetailData>(
		`${baseService.finance + RECEIPT_API}/${encodeURIComponent(id)}`,
		payload,
	);
}

export function deleteReceipt(id: string): Promise<ResponseBody<boolean>> {
	return apiDelete<boolean>(`${baseService.finance + RECEIPT_API}/${encodeURIComponent(id)}`);
}

export function getMonthlyStats(
	startTime?: string,
	endTime?: string,
): Promise<ResponseBody<MonthlyStatData[]>> {
	return apiGet<MonthlyStatData[]>(`${baseService.finance + RECEIPT_API}/stats/monthly`, {
		startTime,
		endTime,
	});
}

export function getPendingItems(limit = 200): Promise<ResponseBody<PendingItemData[]>> {
	return apiGet<PendingItemData[]>(`${baseService.finance + ITEM_API}/pending`, { limit });
}

export function confirmPendingItems(payload: {
	itemIds: string[];
	productId?: string;
	newProduct?: ProductData;
}): Promise<ResponseBody<number>> {
	return apiPost<number>(`${baseService.finance + ITEM_API}/confirm`, payload);
}

export function searchProducts(keyword?: string): Promise<ResponseBody<ProductData[]>> {
	return apiGet<ProductData[]>(`${baseService.finance + PRODUCT_API}/search`, { keyword });
}

export function getPriceTrend(productId: string): Promise<ResponseBody<PriceTrendPointData[]>> {
	return apiGet<PriceTrendPointData[]>(
		`${baseService.finance + PRODUCT_API}/${encodeURIComponent(productId)}/price-trend`,
	);
}

export function getBestPrice(productId: string): Promise<ResponseBody<BestPriceData[]>> {
	return apiGet<BestPriceData[]>(
		`${baseService.finance + PRODUCT_API}/${encodeURIComponent(productId)}/best-price`,
	);
}

export function getMarketCards(keyword?: string): Promise<ResponseBody<MarketCardData[]>> {
	return apiGet<MarketCardData[]>(`${baseService.finance + CARD_API}/list`, { keyword });
}

export function createMarketCard(payload: {
	marketName: string;
	aliases?: string;
	hasCard?: number;
	amount?: number | string;
	remark?: string;
}): Promise<ResponseBody<MarketCardData>> {
	return apiPost<MarketCardData>(baseService.finance + CARD_API, payload);
}

export function rechargeMarketCard(
	cardId: string,
	amount: number | string,
	remark?: string,
): Promise<ResponseBody<MarketCardData>> {
	return apiPost<MarketCardData>(
		`${baseService.finance + CARD_API}/recharge`,
		{ amount, remark },
		{ cardId },
	);
}

export function adjustMarketCard(
	cardId: string,
	amount: number | string,
	remark?: string,
): Promise<ResponseBody<MarketCardData>> {
	return apiPost<MarketCardData>(
		`${baseService.finance + CARD_API}/adjust`,
		{ amount, remark },
		{ cardId },
	);
}

export function getMarketCardTxns(cardId: string): Promise<ResponseBody<MarketCardTxnData[]>> {
	return apiGet<MarketCardTxnData[]>(
		`${baseService.finance + CARD_API}/${encodeURIComponent(cardId)}/txns`,
	);
}
