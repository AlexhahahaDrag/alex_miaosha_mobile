<template>
	<van-popup
		:show="visible"
		position="bottom"
		round
		:style="{ height: '88vh' }"
		data-testid="receipt-detail-popup"
		@update:show="emit('update:visible', $event)"
	>
		<div class="detail-container">
			<div class="detail-header">
				<span class="detail-title">小票详情</span>
				<van-icon
					name="cross"
					size="20"
					data-testid="receipt-detail-close"
					@click="emit('update:visible', false)"
				/>
			</div>

			<div class="detail-body">
				<van-skeleton
					v-if="detailLoading"
					:row="6"
					data-testid="receipt-detail-skeleton"
				/>

				<template v-else-if="detail">
					<!-- 原图预览 -->
					<div
						v-if="detail.receipt.imageUrl"
						class="image-box"
						data-testid="receipt-origin-image"
						@click="previewImage"
					>
						<van-image
							:src="detail.receipt.imageUrl"
							fit="contain"
							height="150"
							width="100%"
						/>
						<span class="image-hint">点击放大原图</span>
					</div>

					<!-- 摘要 & 状态 -->
					<div class="summary-card">
						<div class="summary-top">
							<span class="summary-market">{{ detail.receipt.marketName || '未绑定超市' }}</span>
							<span
								class="status-chip"
								:style="{
									color: badge.color,
									backgroundColor: badge.bg,
								}"
								data-testid="receipt-detail-status"
							>
								{{ badge.text }}
							</span>
						</div>
						<div class="summary-pay">{{ formatMoney(detail.receipt.payAmount) }}</div>
						<div class="summary-meta">
							{{ formatTime(detail.receipt.purchaseTime, dataTimeFormat) }} ·
							{{ RECEIPT_TYPE_LABEL[detail.receipt.receiptType || ''] || '小票' }} ·
							{{ PAY_WAY_LABEL[detail.receipt.payWay || ''] || '现金' }}
						</div>
						<div class="summary-meta">
							折前 {{ formatMoney(detail.receipt.totalAmount) }} · 整单优惠 {{ formatMoney(detail.receipt.orderDiscount) }}
						</div>
					</div>

					<!-- PENDING 引导绑定超市 -->
					<div
						v-if="detail.receipt.checkStatus === 'PENDING'"
						class="alert pending-alert"
						data-testid="receipt-pending-guide"
					>
						未绑定超市或余额不足，未扣卡。请在下方选择超市卡并保存以触发校验补扣。
					</div>
					<!-- DIFF 差额提示 -->
					<div
						v-if="detail.receipt.checkStatus === 'DIFF'"
						class="alert diff-alert"
						data-testid="receipt-diff-guide"
					>
						明细合计与实付存在差额，可修改明细/实付后保存重新校验补扣。
					</div>

					<!-- 明细 -->
					<div class="section-title">商品明细（{{ detail.items.length }}）</div>
					<div
						v-for="item in detail.items"
						:key="item.id"
						class="item-row"
						:class="{ unmatched: !item.productId }"
						:data-testid="`receipt-item-${item.id}`"
					>
						<div class="item-main">
							<div class="item-name">
								{{ item.productName || item.rawName || '未命名商品' }}
								<span
									v-if="!item.productId"
									class="unmatched-chip"
									data-testid="receipt-item-unmatched"
								>
									待归一
								</span>
							</div>
							<div class="item-sub">
								单价 {{ formatMoney(item.unitPrice) }} × {{ item.quantity }} · 折扣 {{ formatMoney(item.discount) }} · 折后
								{{ formatMoney(item.actualAmount) }}
							</div>
						</div>
						<button
							v-if="!item.productId"
							type="button"
							class="match-btn"
							:data-testid="`receipt-match-btn-${item.id}`"
							@click="openMatch(item)"
						>
							归一
						</button>
					</div>

					<!-- 纠错表单 -->
					<div class="section-title">纠错 / 绑定超市</div>
					<div class="edit-form">
						<div class="form-field">
							<span class="form-label">超市卡</span>
							<select
								v-model="form.marketCardId"
								class="form-select"
								data-testid="receipt-edit-card"
							>
								<option value="">不绑定（自动识别）</option>
								<option
									v-for="card in cards"
									:key="card.id || card.marketName"
									:value="String(card.id || '')"
								>
									{{ card.marketName }}
								</option>
							</select>
						</div>
						<van-field
							v-model="form.payAmount"
							type="number"
							label="实付金额"
							placeholder="请输入实付金额"
							data-testid="receipt-edit-pay-amount"
						/>
						<van-field
							v-model="form.orderDiscount"
							type="number"
							label="整单优惠"
							placeholder="0.00"
							data-testid="receipt-edit-order-discount"
						/>
						<van-field
							v-model="form.remark"
							label="备注"
							placeholder="可选"
							data-testid="receipt-edit-remark"
						/>
					</div>
				</template>

				<div
					v-else
					class="empty-hint"
				>
					未找到小票详情
				</div>
			</div>

			<!-- 底部操作：detailLoading 时彻底隐藏，防误触提交空数据 -->
			<div
				v-if="!detailLoading && detail"
				class="detail-footer"
			>
				<button
					type="button"
					class="danger-btn"
					:disabled="saving"
					data-testid="receipt-delete-btn"
					@click="handleDelete"
				>
					作废
				</button>
				<button
					type="button"
					class="save-btn"
					:disabled="saving"
					data-testid="receipt-save-btn"
					@click="handleSave"
				>
					{{ saving ? '保存中…' : '保存并校验' }}
				</button>
			</div>
		</div>

		<!-- 待归一快捷归一弹窗 -->
		<van-popup
			v-model:show="matchVisible"
			position="bottom"
			round
			:style="{ height: '55vh' }"
		>
			<div class="match-panel">
				<div class="detail-header">
					<span class="detail-title">关联标准商品</span>
					<van-icon
						name="cross"
						size="20"
						@click="matchVisible = false"
					/>
				</div>
				<van-search
					v-model="matchKeyword"
					placeholder="搜索品牌 / 商品名 / 规格"
					data-testid="receipt-match-search"
					@search="loadProducts"
				/>
				<div class="match-results">
					<div
						v-for="product in products"
						:key="product.id"
						class="match-row"
						:data-testid="`receipt-match-product-${product.id}`"
						@click="confirmMatch(product.id)"
					>
						<div>{{ [product.brand, product.name, product.spec].filter(Boolean).join(' ') }}</div>
						<van-icon name="arrow" />
					</div>
				</div>
				<button
					type="button"
					class="save-btn match-create"
					data-testid="receipt-match-create"
					@click="confirmMatch(undefined, true)"
				>
					以原文新建标准商品
				</button>
			</div>
		</van-popup>
	</van-popup>
</template>

<script setup lang="ts">
import { showConfirmDialog, showFailToast, showImagePreview, showToast } from 'vant';
import { formatTime, dataTimeFormat } from '@/utils/dayjs';
import { triggerHaptic } from '@/utils/haptics';
import {
	PAY_WAY_LABEL,
	RECEIPT_TYPE_LABEL,
	type MarketCardData,
	type ProductData,
	type ReceiptDetailData,
	type ReceiptItemData,
	type ReceiptUpdateData,
} from '@/views/selfFinance/receiptCompare/config';
import {
	confirmPendingItems,
	deleteReceipt,
	getReceiptDetail,
	searchProducts,
	updateReceipt,
} from '@/views/selfFinance/receiptCompare/api';
import { deriveStatusBadge, formatMoney } from '@/views/selfFinance/receiptCompare/utils/receiptUtils';

interface Props {
	visible: boolean;
	receiptId: string;
	cards: MarketCardData[];
}

const props = defineProps<Props>();
const emit = defineEmits<{
	(e: 'update:visible', value: boolean): void;
	(e: 'changed'): void;
}>();

const detailLoading = ref<boolean>(false);
const detail = ref<ReceiptDetailData | null>(null);
const saving = ref<boolean>(false);
const form = ref<ReceiptUpdateData>({});

const matchVisible = ref<boolean>(false);
const matchKeyword = ref<string>('');
const matchTarget = ref<ReceiptItemData | null>(null);
const products = ref<ProductData[]>([]);

const badge = computed(() =>
	deriveStatusBadge(detail.value?.receipt || {}, Boolean(detail.value?.items?.some((i) => !i.productId))),
);

const loadDetail = async () => {
	if (!props.receiptId) return;
	detailLoading.value = true;
	detail.value = null;
	form.value = {};
	try {
		const { code, data, message } = await getReceiptDetail(props.receiptId);
		if (String(code) === '200' && data?.receipt?.id) {
			detail.value = data;
			form.value = {
				marketCardId: data.receipt.marketCardId || '',
				payAmount: data.receipt.payAmount,
				orderDiscount: data.receipt.orderDiscount,
				remark: data.receipt.remark || '',
			};
		} else {
			showFailToast(message || '小票详情加载失败');
		}
	} catch (error: unknown) {
		showFailToast((error as Error)?.message || '小票详情加载失败');
	} finally {
		detailLoading.value = false;
	}
};

watch(
	() => [props.visible, props.receiptId] as const,
	([visible, id]) => {
		if (visible && id) {
			void loadDetail();
		} else {
			detail.value = null;
			form.value = {};
		}
	},
	{ immediate: true },
);

const previewImage = () => {
	const url = detail.value?.receipt.imageUrl;
	if (url) {
		showImagePreview([url]);
		triggerHaptic('light');
	}
};

const handleSave = async () => {
	if (!detail.value || saving.value) return;
	saving.value = true;
	try {
		const payload: ReceiptUpdateData = {
			...form.value,
			payAmount: form.value.payAmount === '' ? undefined : form.value.payAmount,
			orderDiscount: form.value.orderDiscount === '' ? undefined : form.value.orderDiscount,
			marketCardId: form.value.marketCardId || undefined,
		};
		const { code, data, message } = await updateReceipt(String(detail.value.receipt.id), payload);
		if (String(code) === '200') {
			triggerHaptic('success');
			if (data) detail.value = data;
			showToast('已保存并重新校验');
			emit('changed');
		} else {
			triggerHaptic('error');
			showFailToast(message || '保存失败');
		}
	} catch (error: unknown) {
		triggerHaptic('error');
		showFailToast((error as Error)?.message || '保存失败');
	} finally {
		saving.value = false;
	}
};

const handleDelete = async () => {
	if (!detail.value) return;
	try {
		await showConfirmDialog({
			title: '作废小票',
			message: '作废后已扣卡余额将自动冲正退回，确认继续？',
			confirmButtonText: '确认作废',
			confirmButtonColor: '#DC2626',
		});
	} catch {
		return;
	}
	saving.value = true;
	try {
		const { code, message } = await deleteReceipt(String(detail.value.receipt.id));
		if (String(code) === '200') {
			triggerHaptic('heavy');
			showToast('已作废并冲正');
			emit('update:visible', false);
			emit('changed');
		} else {
			showFailToast(message || '作废失败');
		}
	} catch (error: unknown) {
		showFailToast((error as Error)?.message || '作废失败');
	} finally {
		saving.value = false;
	}
};

const loadProducts = async () => {
	const { code, data } = await searchProducts(matchKeyword.value || undefined);
	if (String(code) === '200') {
		products.value = data || [];
	}
};

const openMatch = async (item: ReceiptItemData) => {
	matchTarget.value = item;
	matchKeyword.value = item.rawName || item.productName || '';
	matchVisible.value = true;
	await loadProducts();
};

const confirmMatch = async (productId?: string, createNew = false) => {
	if (!matchTarget.value?.id) return;
	const itemId = String(matchTarget.value.id);
	try {
		const { code, message } = await confirmPendingItems({
			itemIds: [itemId],
			...(createNew
				? {
					newProduct: {
						name: matchTarget.value.rawName || matchTarget.value.productName || '',
					},
				}
				: { productId: String(productId) }),
		});
		if (String(code) === '200') {
			triggerHaptic('success');
			showToast('已归一');
			matchVisible.value = false;
			await loadDetail();
			emit('changed');
		} else {
			showFailToast(message || '归一失败');
		}
	} catch (error: unknown) {
		showFailToast((error as Error)?.message || '归一失败');
	}
};
</script>

<style lang="less" scoped>
.detail-container {
	display: flex;
	flex-direction: column;
	height: 100%;
	background: #f5f7fa;
}

.detail-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 14px 16px;
	background: #ffffff;
}

.detail-title {
	font-size: 16px;
	font-weight: 700;
	color: #1f2937;
}

.detail-body {
	flex: 1;
	overflow-y: auto;
	padding: 12px 14px;
}

.image-box {
	position: relative;
	background: #ffffff;
	border-radius: 16px;
	overflow: hidden;
	margin-bottom: 10px;
}

.image-hint {
	position: absolute;
	right: 10px;
	bottom: 8px;
	font-size: 11px;
	color: #ffffff;
	background: rgba(0, 0, 0, 0.45);
	padding: 2px 7px;
	border-radius: 8px;
}

.summary-card {
	background: #ffffff;
	border-radius: 16px;
	padding: 14px;
	margin-bottom: 10px;
}

.summary-top {
	display: flex;
	justify-content: space-between;
	align-items: center;
}

.summary-market {
	font-size: 16px;
	font-weight: 700;
	color: #1f2937;
}

.status-chip {
	font-size: 11px;
	font-weight: 600;
	padding: 3px 8px;
	border-radius: 8px;
}

.summary-pay {
	font-size: 26px;
	font-weight: 800;
	color: #1f2937;
	font-variant-numeric: tabular-nums;
	margin: 6px 0;
}

.summary-meta {
	font-size: 12px;
	color: #9ca3af;
	line-height: 1.6;
}

.alert {
	border-radius: 12px;
	padding: 10px 12px;
	font-size: 12px;
	line-height: 1.5;
	margin-bottom: 10px;
}

.pending-alert {
	background: #dbeafe;
	color: #1d4ed8;
}

.diff-alert {
	background: #fee2e2;
	color: #b91c1c;
}

.section-title {
	font-size: 14px;
	font-weight: 700;
	color: #1f2937;
	margin: 14px 2px 8px;
}

.item-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	gap: 8px;
	background: #ffffff;
	border-radius: 12px;
	padding: 10px 12px;
	margin-bottom: 6px;

	&.unmatched {
		background: #fef3c7;
	}
}

.item-name {
	font-size: 13px;
	font-weight: 600;
	color: #1f2937;
}

.item-sub {
	font-size: 11px;
	color: #6b7280;
	margin-top: 4px;
	font-variant-numeric: tabular-nums;
}

.unmatched-chip {
	font-size: 10px;
	color: #b45309;
	background: #fde68a;
	border-radius: 6px;
	padding: 1px 5px;
	margin-left: 4px;
}

.match-btn {
	border: none;
	border-radius: 10px;
	background: #4f46e5;
	color: #ffffff;
	font-size: 12px;
	font-weight: 600;
	padding: 6px 10px;
	white-space: nowrap;
}

.edit-form {
	background: #ffffff;
	border-radius: 14px;
	padding: 4px 12px 10px;
}

.form-field {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 10px 0;
	border-bottom: 1px solid #f3f4f6;
}

.form-label {
	font-size: 14px;
	color: #1f2937;
	min-width: 68px;
}

.form-select {
	flex: 1;
	min-width: 0;
	border: none;
	background: transparent;
	font-size: 13px;
	color: #1f2937;
	outline: none;
}

.detail-footer {
	display: flex;
	gap: 10px;
	padding: 10px 14px;
	background: #ffffff;
	border-top: 1px solid #f3f4f6;
}

.danger-btn {
	flex: 1;
	height: 40px;
	border: 1px solid #fecaca;
	border-radius: 12px;
	background: #fef2f2;
	color: #b91c1c;
	font-size: 14px;
	font-weight: 700;
}

.save-btn {
	flex: 2;
	height: 40px;
	border: none;
	border-radius: 12px;
	background: linear-gradient(135deg, #4f46e5, #6366f1);
	color: #ffffff;
	font-size: 14px;
	font-weight: 700;

	&:disabled {
		opacity: 0.45;
	}
}

.match-panel {
	display: flex;
	flex-direction: column;
	height: 100%;
}

.match-results {
	flex: 1;
	overflow-y: auto;
	padding: 0 14px;
}

.match-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 12px 4px;
	border-bottom: 1px solid #f3f4f6;
	font-size: 13px;
	color: #1f2937;
}

.match-create {
	margin: 10px 14px 16px;
	flex: none;
}

.empty-hint {
	text-align: center;
	font-size: 13px;
	color: #9ca3af;
	padding: 30px 0;
}
</style>
