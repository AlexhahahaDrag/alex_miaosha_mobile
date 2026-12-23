// 金额展示格式化底座（纯数字千分位 + 带币种符号两种形态）
type NumericInput = number | string | { toNumber(): number } | null | undefined;

function toNumeric(value: NumericInput): number {
	if (value === undefined || value === null || value === '') return NaN;
	if (typeof value === 'number') return value;
	if (typeof value === 'string') return Number(value);
	return value.toNumber();
}

/** 纯数字格式化（千分位 + 可配置小数位，不含币种符号） */
export function formatAmount(value: NumericInput, decimals = 2, emptyText = '0.00'): string {
	const num = toNumeric(value);
	if (isNaN(num)) return emptyText;
	return num.toLocaleString('zh-CN', {
		minimumFractionDigits: decimals,
		maximumFractionDigits: decimals,
	});
}

/** 带币种符号格式化（默认无千分位；可定制空/非法值占位、符号与千分位） */
export function formatMoney(
	value?: NumericInput,
	emptyText = '￥0.00',
	currency = '￥',
	thousands = false,
): string {
	if (value === undefined || value === null || value === '') return emptyText;
	const amount = toNumeric(value);
	if (isNaN(amount)) return emptyText;
	const body = thousands ? formatAmount(amount, 2, '') : amount.toFixed(2);
	return `${currency}${body}`;
}
