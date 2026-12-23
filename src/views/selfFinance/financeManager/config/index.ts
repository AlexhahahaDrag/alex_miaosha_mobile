import type { Dayjs } from '@/utils/dayjs';
import { formatMoney } from '@/utils/amountInfo';

/** 记账分组金额（半角 ¥ + 千分位 + 绝对值） */
export const formatCurrency = (value: number): string =>
	formatMoney(Math.abs(value || 0), '¥0.00', '¥', true);

export interface FromSourceTransferItem {
	value: string;
	label: string;
	name: string;
}

export interface FinanceManagerData {
	id?: string;
	orgId?: string;
	name?: string;
	typeCode?: string;
	typeName?: string;
	amount?: number;
	fromSource?: string;
	fromSourceName?: string;
	isValid?: string;
	bigTypeCode?: string;
	belongTo?: number;
	belongToName?: string;
	incomeAndExpenses?: string;
	incomeAndExpensesName?: string;
	infoDate?: string | Dayjs | null;
	infoDateStart?: string;
	infoDateEnd?: string;
	typeCodes?: string[];
	description?: string;
}

export interface FinanceBudgetStatusVo {
	id?: string;
	orgId?: string;
	belongTo?: string;
	budgetMonth?: string;
	yearMonth?: string;
	incomeAndExpenses?: string;
	budgetAmount?: number;
	categoryCodes?: string[];
	categoryNames?: string[];
	actualExpense?: number;
	remainingAmount?: number;
	usagePercent?: number;
	isOverBudget?: boolean;
	isInherited?: boolean;
}

export interface FinanceBudgetSaveReq {
	id?: string;
	orgId?: string;
	belongTo?: string | number;
	budgetMonth?: string;
	yearMonth?: string;
	incomeAndExpenses?: string;
	budgetAmount: number;
	categoryCodes?: string[];
}

export interface FinanceBudgetAiRecommendReq {
	budgetMonth?: string;
	belongTo?: string | number;
	targetMode?: string;
}

export interface FinanceBudgetAiRecommendVo {
	budgetMonth?: string;
	avgMonthlyExpense?: number;
	recommendAmount?: number;
	savingAmount?: number;
	moderateAmount?: number;
	relaxedAmount?: number;
	recommendedCategories?: string[];
	healthAdvice?: string;
	dailyLimitSuggest?: number;
	isFallback?: boolean;
}

export interface FinanceBudgetAiParseReq {
	command: string;
	budgetMonth?: string;
}

export interface FinanceBudgetAiParseVo {
	hasBudget?: boolean;
	amount?: number;
	hasCategories?: boolean;
	categories?: string[];
	isFallback?: boolean;
	reasoning?: string;
}

export interface UniversalFinanceAiParseReq {
	scene?: 'AUTO_DETECT' | 'DAILY_EXPENSE' | 'SHOP_RECEIPT' | 'PREPAID_CARD';
	text: string;
	belongTo?: string | number;
}

export interface UniversalFinanceReceiptItem {
	itemName?: string;
	unitPrice?: number;
	quantity?: number;
	subtotal?: number;
}

export interface UniversalFinanceAiParseVo {
	targetScene?: string;
	incomeAndExpenses?: string;
	amount?: number;
	name?: string;
	typeCode?: string;
	typeName?: string;
	fromSource?: string;
	fromSourceName?: string;
	infoDate?: string;
	belongTo?: string;
	belongToName?: string;
	description?: string;
	prepaidCardId?: string;
	prepaidCardName?: string;
	prepaidCardBalance?: number;
	receiptItems?: UniversalFinanceReceiptItem[];
	parseEngine?: string;
	reasoning?: string;
}

export interface UniversalFinanceAiStageVo {
	stage:
		| 'SCENE_ANALYSIS'
		| 'EXTRACTING_AMOUNT'
		| 'STRUCTURING_ITEMS'
		| 'MATCHING_ENTITIES'
		| 'COMPLETE'
		| 'ERROR';
	progress: number;
	message: string;
	partialData?: UniversalFinanceAiParseVo;
}

export const fromSourceTransferList: FromSourceTransferItem[] = [
	{ value: 'xj', label: 'cash', name: '现金' },
	{ value: 'yhk', label: 'card', name: '银行卡' },
	{ value: 'zfb', label: 'zhifubao', name: '支付宝' },
	{ value: 'wx', label: 'weChat', name: '微信' },
	{ value: 'mt', label: 'meituan', name: '美团' },
	{ value: 'hb', label: 'huabei', name: '花呗' },
	{ value: 'bt', label: 'whiteBar', name: '白条' },
	{ value: 'hf', label: 'telCharge', name: '话费充值' },
	{ value: 'rqf', label: 'gasCharge', name: '燃气充值' },
	{ value: 'sf', label: 'waterCharge', name: '水电费' },
	{ value: 'df', label: 'electricCharge', name: '电费' },
	{ value: 'jd', label: 'jingdong', name: '京东' },
	{ value: 'other', label: '', name: '其他' },
];

export const categoryEmojiMap: Record<string, string> = {
	转账: '🔄',
	餐饮: '🍱',
	美食: '🍱',
	饭: '🍚',
	外卖: '🥡',
	买菜: '🥬',
	菜: '🥬',
	日常交通: '🚗',
	交通: '🚗',
	出行: '🚕',
	打车: '🚕',
	地铁: '🚇',
	加油: '⛽',
	日用百货: '🛒',
	日用: '🛒',
	杂物: '📦',
	超市: '🏪',
	购物: '🛍️',
	服饰: '👔',
	剪发: '💇',
	理发: '💇',
	美发: '💇',
	美容: '💄',
	护肤: '🧴',
	水费: '💧',
	水: '💧',
	电费: '⚡',
	燃气费: '🔥',
	取暖: '🔥',
	生活缴费: '🧾',
	物业: '🏘️',
	话费: '📱',
	通讯: '📱',
	网费: '🌐',
	零食: '🍿',
	水果: '🍎',
	饮品: '☕',
	咖啡: '☕',
	奶茶: '🧋',
	工资: '💰',
	奖金: '🧧',
	年金: '📈',
	理财: '📈',
	投资: '📈',
	保险: '🛡️',
	礼金: '🎁',
	红包: '🧧',
	房租: '🏠',
	住房: '🏠',
	房贷: '🏦',
	公司: '🏢',
	办公: '🏢',
	数码: '🎧',
	耳机: '🎧',
	医疗: '💊',
	看病: '🏥',
	娱乐: '🎮',
	电影: '🎬',
	运动: '🏃',
	健身: '🏋️',
	教育: '📚',
	学习: '📚',
	旅行: '✈️',
	酒店: '🏨',
	宠物: '🐾',
};

export const getCategoryEmoji = (name?: string): string => {
	if (!name) return '🏷️';
	if (categoryEmojiMap[name]) return categoryEmojiMap[name];
	for (const [key, emoji] of Object.entries(categoryEmojiMap)) {
		if (name.includes(key)) {
			return emoji;
		}
	}
	return '🏷️';
};

export const rulesRef = reactive({
	name: [
		{
			required: true,
			message: '名称不能为空！',
		},
	],
	amount: [
		{
			required: true,
			message: '金额不能为空！',
		},
	],
	typeCode: [
		{
			required: true,
			message: '类别不能为空！',
		},
	],
	fromSource: [
		{
			required: true,
			message: '支付方式不能为空！',
		},
	],
	incomeAndExpenses: [
		{
			required: true,
			message: '收支类型不能为空！',
		},
	],
	isValid: [
		{
			required: true,
			message: '状态不能为空！',
		},
	],
	infoDate: [
		{
			required: true,
			message: '业务时间不能为空！',
		},
	],
	belongTo: [
		{
			required: true,
			message: '属于不能为空！',
		},
	],
});
