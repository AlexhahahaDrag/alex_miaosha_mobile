const ID_KEY_RE = /Id$/;

/** 后端 VO 的 Long 主键/外键序列化为字符串，这里把所有 id / *Id 字段统一收敛为 string。 */
export function shouldNormalizeReceiptId(key: string): boolean {
	return key === 'id' || ID_KEY_RE.test(key);
}

export function normalizeReceiptIds<T>(value: T): T {
	if (Array.isArray(value)) {
		return value.map((item) => normalizeReceiptIds(item)) as unknown as T;
	}
	if (value && typeof value === 'object') {
		const result: Record<string, unknown> = {};
		Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
			if (shouldNormalizeReceiptId(key) && item !== null && item !== undefined) {
				result[key] = String(item);
			} else {
				result[key] = normalizeReceiptIds(item);
			}
		});
		return result as T;
	}
	return value;
}
