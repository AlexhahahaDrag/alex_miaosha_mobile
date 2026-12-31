import { describe, expect, it } from 'vitest';
import {
	normalizeReceiptIds,
	shouldNormalizeReceiptId,
} from '@/views/selfFinance/receiptCompare/api/normalize';
import {
	buildReceiptFilterQuery,
	buildTrendGeometry,
	calcUnitPrice,
	deriveStatusBadge,
	formatMoney,
	formatSignedMoney,
	groupTrendByMarket,
} from '@/views/selfFinance/receiptCompare/utils/receiptUtils';

const BIG_ID = '2026123100000000001';

describe('receiptCompare normalizeReceiptIds', () => {
	it('只归一 id 与 *Id 字段，且保持 19 位长整型字符串精度', () => {
		expect(shouldNormalizeReceiptId('id')).toBe(true);
		expect(shouldNormalizeReceiptId('marketCardId')).toBe(true);
		expect(shouldNormalizeReceiptId('totalAmount')).toBe(false);

		const input = {
			id: BIG_ID,
			receipt: { id: BIG_ID, marketCardId: BIG_ID, payAmount: '86.40' },
			items: [{ id: BIG_ID, productId: BIG_ID, quantity: '1.250' }],
		};
		const normalized = normalizeReceiptIds(input);
		expect(normalized.id).toBe(BIG_ID);
		expect(normalized.receipt.id).toBe(BIG_ID);
		expect(normalized.receipt.marketCardId).toBe(BIG_ID);
		expect(normalized.receipt.payAmount).toBe('86.40');
		expect(normalized.items[0].productId).toBe(BIG_ID);
		expect(normalized.items[0].quantity).toBe('1.250');
	});

	it('对 null/undefined 与非对象值安全透传', () => {
		expect(normalizeReceiptIds(null)).toBeNull();
		expect(normalizeReceiptIds(undefined)).toBeUndefined();
		expect(normalizeReceiptIds('abc')).toBe('abc');
	});
});

describe('receiptCompare status & amount helpers', () => {
	it('状态徽章按后端优先级：PENDING > DIFF > PRICE_TAG > 待归一 > OK', () => {
		expect(deriveStatusBadge({ checkStatus: 'PENDING', receiptType: 'PAPER' }, true).text).toBe(
			'待绑超市',
		);
		expect(deriveStatusBadge({ checkStatus: 'DIFF' }, true).text).toBe('金额异常');
		expect(deriveStatusBadge({ checkStatus: 'OK', receiptType: 'PRICE_TAG' }).text).toBe('仅记价');
		expect(deriveStatusBadge({ checkStatus: 'OK' }, true).text).toBe('待归一');
		expect(deriveStatusBadge({ checkStatus: 'OK' }).text).toBe('已扣卡/正常');
	});

	it('金额与单价计算支持三位小数称重', () => {
		expect(formatMoney('86.4')).toBe('¥86.40');
		expect(formatMoney(undefined)).toBe('¥0.00');
		expect(formatSignedMoney('-86.40')).toBe('-86.40');
		expect(formatSignedMoney(500)).toBe('+500.00');
		expect(calcUnitPrice('18.75', '1.250')).toBe(15);
		expect(calcUnitPrice('10', '0')).toBe(0);
	});

	it('筛选映射使用后端 pendingOnly 与类型/时间条件', () => {
		expect(buildReceiptFilterQuery('pending', '2026-12-01 00:00:00', '2026-12-31 23:59:59')).toEqual({
			pendingOnly: true,
		});
		expect(buildReceiptFilterQuery('priceTag', '', '')).toEqual({ receiptType: 'PRICE_TAG' });
		expect(buildReceiptFilterQuery('month', '2026-12-01 00:00:00', '2026-12-31 23:59:59')).toEqual({
			startTime: '2026-12-01 00:00:00',
			endTime: '2026-12-31 23:59:59',
		});
		expect(buildReceiptFilterQuery('all', '', '')).toEqual({});
	});
});

describe('receiptCompare price trend grouping', () => {
	const points = [
		{ marketName: '永辉', purchaseTime: '2026-12-01 10:00:00', unitPrice: '5.00', isPurchased: 1 },
		{ marketName: '沃尔玛', purchaseTime: '2026-12-02 10:00:00', unitPrice: '4.50', isPurchased: 1 },
		{ marketName: '永辉', purchaseTime: '2026-12-03 10:00:00', unitPrice: '4.20', isPurchased: 0 },
		{ marketName: '永辉', purchaseTime: '2026-12-04 10:00:00', unitPrice: '5.20', isPurchased: 1 },
	];

	it('按超市分组独立连线，价签点不混入已购买实线', () => {
		const series = groupTrendByMarket(points);
		expect(series.map((s) => s.marketName).sort()).toEqual(['永辉', '沃尔玛']);
		expect(series[0].color).not.toBe(series[1].color);

		const geometry = buildTrendGeometry(series);
		const yonghui = geometry.find((s) => s.marketName === '永辉');
		const walmart = geometry.find((s) => s.marketName === '沃尔玛');
		expect(yonghui?.purchasedPoints).toHaveLength(2);
		expect(yonghui?.tagPoints).toHaveLength(1);
		expect(walmart?.tagPoints).toHaveLength(0);
	});

	it('所有点坐标落在画布内，单点集合不会除以零', () => {
		const geometry = buildTrendGeometry(groupTrendByMarket(points), 340, 180, 18);
		geometry.forEach((series) => {
			[...series.purchasedPoints, ...series.tagPoints].forEach((g) => {
				expect(g.x).toBeGreaterThanOrEqual(18);
				expect(g.x).toBeLessThanOrEqual(322);
				expect(g.y).toBeGreaterThanOrEqual(18);
				expect(g.y).toBeLessThanOrEqual(162);
			});
		});
		expect(buildTrendGeometry([])).toEqual([]);
	});
});
