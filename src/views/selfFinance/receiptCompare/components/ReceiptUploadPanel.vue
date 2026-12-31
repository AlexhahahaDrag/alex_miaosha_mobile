<template>
	<div class="upload-panel">
		<!-- 类型分段 -->
		<div class="segment-row">
			<button
				v-for="option in UPLOAD_TYPE_OPTIONS"
				:key="option.value"
				type="button"
				class="segment-pill"
				:class="{ active: receiptType === option.value }"
				:data-testid="`receipt-type-${option.value}`"
				@click="selectType(option.value)"
			>
				{{ option.label }}
			</button>
		</div>

		<!-- 超市选择（选填，默认自动识别） -->
		<div
			v-if="receiptType !== 'PRICE_TAG'"
			class="market-select"
		>
			<span class="market-select-label">超市</span>
			<select
				v-model="selectedCardId"
				class="market-select-control"
				data-testid="receipt-market-select"
			>
				<option value="">自动识别 / 选填超市</option>
				<option
					v-for="card in cards"
					:key="card.id || card.marketName"
					:value="card.id || ''"
				>
					{{ card.marketName }}
				</option>
			</select>
			<span
				v-if="selectedCard"
				class="market-tag"
				:class="{ cash: selectedCard.hasCard === 0 }"
			>
				{{ selectedCard.hasCard === 0 ? '现金 · 无卡' : '储值卡' }}
			</span>
		</div>

		<!-- 大上传区：直传原图，压缩由后端 ReceiptImageUtil 负责，保证 image_hash 与 OSS 原图一致 -->
		<div
			class="upload-zone"
			:class="{ uploading }"
			data-testid="receipt-upload-zone"
		>
			<van-uploader
				:after-read="afterRead"
				:before-read="beforeRead"
				:max-count="1"
				:accept="UPLOAD_ACCEPT"
				:disabled="uploading"
				:show-upload="false"
				class="uploader-slot"
			>
				<div class="upload-placeholder">
					<van-icon
						name="camera"
						size="34"
						color="#6366F1"
					/>
					<div class="upload-title">
						{{ uploading ? '正在识别小票…' : '拍照 / 相册选择小票' }}
					</div>
					<div class="upload-sub">
						{{ uploading ? '视觉识别可能需要几十秒，请稍候' : '支持 JPG / PNG / WEBP，原图上传 ≤ 10MB' }}
					</div>
				</div>
			</van-uploader>
			<div class="upload-actions">
				<label
					class="camera-btn"
					data-testid="receipt-camera-btn"
				>
					直接拍照
					<input
						type="file"
						:accept="UPLOAD_ACCEPT"
						capture="environment"
						:disabled="uploading"
						@change="onCameraChange"
					/>
				</label>
				<button
					type="button"
					class="submit-btn"
					:disabled="uploading || !pickedFile"
					data-testid="receipt-submit-btn"
					@click="submitUpload"
				>
					{{ uploading ? '识别中…' : '上传并识别' }}
				</button>
			</div>
		</div>

		<!-- 最近识别 & 待处理角标 -->
		<div class="recent-header">
			<span class="recent-title">最近识别</span>
			<span
				v-if="summary.pendingReceiptCount > 0"
				class="pending-badge"
				data-testid="receipt-pending-badge"
				@click="emit('open-pending')"
			>
				{{ summary.pendingReceiptCount }} 待处理
			</span>
		</div>
		<div
			v-if="!recentReceipts.length"
			class="empty-hint"
		>
			暂无识别记录，拍一张小票开始吧
		</div>
		<div
			v-for="item in recentReceipts"
			:key="item.id"
			class="recent-item"
			:data-testid="`receipt-recent-${item.id}`"
			@click="emit('open-receipt', String(item.id))"
		>
			<div class="recent-main">
				<div class="recent-market">{{ item.marketName || '未绑定超市' }}</div>
				<div class="recent-time">{{ formatTime(item.purchaseTime, dataTimeFormat) }}</div>
			</div>
			<div class="recent-right">
				<div class="recent-amount">{{ formatMoney(item.payAmount) }}</div>
				<span
					class="status-chip"
					:style="{ color: badgeOf(item).color, backgroundColor: badgeOf(item).bg }"
				>
					{{ badgeOf(item).text }}
				</span>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { showFailToast, showToast } from 'vant';
import { formatTime, dataTimeFormat } from '@/utils/dayjs';
import { triggerHaptic } from '@/utils/haptics';
import {
	UPLOAD_ACCEPT,
	UPLOAD_TYPE_OPTIONS,
	MAX_UPLOAD_BYTES,
	type MarketCardData,
	type ReceiptDetailData,
	type ReceiptInfoData,
	type ReceiptPendingSummaryData,
} from '@/views/selfFinance/receiptCompare/config';
import { uploadReceipt } from '@/views/selfFinance/receiptCompare/api';
import { deriveStatusBadge, formatMoney } from '@/views/selfFinance/receiptCompare/utils/receiptUtils';

interface Props {
	cards: MarketCardData[];
	recentReceipts: ReceiptInfoData[];
	summary: ReceiptPendingSummaryData;
}

const props = defineProps<Props>();
const emit = defineEmits<{
	(e: 'uploaded', detail: ReceiptDetailData): void;
	(e: 'duplicate', receiptId: string): void;
	(e: 'open-pending'): void;
	(e: 'open-receipt', receiptId: string): void;
}>();

const receiptType = ref<string>('PAPER');
const selectedCardId = ref<string>('');
const pickedFile = ref<File | null>(null);
const uploading = ref<boolean>(false);

const selectedCard = computed(() => props.cards.find((card) => String(card.id) === selectedCardId.value));

const selectType = (value: string) => {
	receiptType.value = value;
	triggerHaptic('selection');
	if (value === 'PRICE_TAG') {
		selectedCardId.value = '';
	}
};

const badgeOf = (receipt: ReceiptInfoData) => deriveStatusBadge(receipt);

const validateFile = (file?: File): boolean => {
	if (!file) return false;
	if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
		showFailToast('仅支持 JPG / PNG / WEBP 图片');
		return false;
	}
	if (file.size > MAX_UPLOAD_BYTES) {
		showFailToast('图片不能超过 10MB');
		return false;
	}
	return true;
};

const beforeRead = (file: File | File[]): boolean => {
	const target = Array.isArray(file) ? file[0] : file;
	return validateFile(target);
};

const afterRead = (item: { file?: File | File[] }) => {
	const target = Array.isArray(item.file) ? item.file[0] : item.file;
	if (!validateFile(target)) return;
	pickedFile.value = target || null;
	triggerHaptic('light');
};

const onCameraChange = (event: Event) => {
	const input = event.target as HTMLInputElement;
	const file = input.files?.[0];
	if (validateFile(file)) {
		pickedFile.value = file || null;
		triggerHaptic('light');
	}
	input.value = '';
};

const submitUpload = async () => {
	const file = pickedFile.value;
	if (!file || uploading.value) return;
	uploading.value = true;
	try {
		const formData = new FormData();
		formData.append('file', file);
		formData.append('receiptType', receiptType.value);
		if (selectedCardId.value) {
			formData.append('marketCardId', selectedCardId.value);
		}
		const { code, data, message } = await uploadReceipt(formData);
		if (String(code) === '200' && data?.receipt?.id) {
			triggerHaptic('success');
			pickedFile.value = null;
			if (data.duplicate) {
				showToast('该小票已存在');
				emit('duplicate', String(data.receipt.id));
			} else {
				showToast('识别完成');
				emit('uploaded', data);
			}
		} else {
			triggerHaptic('error');
			showFailToast(message || '识别失败，请重试');
		}
	} catch (error: unknown) {
		triggerHaptic('error');
		showFailToast((error as Error)?.message || '识别超时或网络异常，请重试');
	} finally {
		uploading.value = false;
	}
};
</script>

<style lang="less" scoped>
.upload-panel {
	padding: 12px 14px 20px;
}

.segment-row {
	display: flex;
	gap: 8px;
	margin-bottom: 12px;
}

.segment-pill {
	flex: 1;
	height: 36px;
	border: none;
	border-radius: 18px;
	background: #ffffff;
	color: #4b5563;
	font-size: 13px;
	font-weight: 600;
	transition: all 0.2s ease;

	&.active {
		background: linear-gradient(135deg, #4f46e5, #6366f1);
		color: #ffffff;
		box-shadow: 0 4px 12px rgba(79, 70, 229, 0.24);
	}
}

.market-select {
	display: flex;
	align-items: center;
	gap: 8px;
	background: #ffffff;
	border-radius: 12px;
	padding: 10px 12px;
	margin-bottom: 12px;
}

.market-select-label {
	font-size: 13px;
	color: #6b7280;
	white-space: nowrap;
}

.market-select-control {
	flex: 1;
	min-width: 0;
	border: none;
	background: transparent;
	font-size: 13px;
	color: #1f2937;
	outline: none;
}

.market-tag {
	font-size: 11px;
	padding: 3px 8px;
	border-radius: 10px;
	background: #e0e7ff;
	color: #4338ca;
	white-space: nowrap;

	&.cash {
		background: #f3f4f6;
		color: #4b5563;
	}
}

.upload-zone {
	background: #ffffff;
	border: 1.5px dashed #c7d2fe;
	border-radius: 16px;
	padding: 18px 16px 14px;
	text-align: center;

	&.uploading {
		opacity: 0.85;
	}
}

.uploader-slot {
	width: 100%;
}

.upload-placeholder {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 6px;
	padding: 8px 0 14px;
}

.upload-title {
	font-size: 15px;
	font-weight: 700;
	color: #1f2937;
}

.upload-sub {
	font-size: 12px;
	color: #9ca3af;
}

.upload-actions {
	display: flex;
	gap: 10px;
}

.camera-btn {
	position: relative;
	flex: 1;
	height: 40px;
	line-height: 40px;
	border-radius: 12px;
	border: 1px solid #c7d2fe;
	color: #4f46e5;
	font-size: 14px;
	font-weight: 600;
	cursor: pointer;

	input {
		position: absolute;
		inset: 0;
		opacity: 0;
		width: 100%;
		height: 100%;
	}
}

.submit-btn {
	flex: 1.4;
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

.recent-header {
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 18px 2px 10px;
}

.recent-title {
	font-size: 15px;
	font-weight: 700;
	color: #1f2937;
}

.pending-badge {
	font-size: 11px;
	font-weight: 700;
	color: #b45309;
	background: #fef3c7;
	border-radius: 10px;
	padding: 3px 8px;
}

.empty-hint {
	text-align: center;
	font-size: 13px;
	color: #9ca3af;
	padding: 18px 0;
}

.recent-item {
	display: flex;
	justify-content: space-between;
	align-items: center;
	background: #ffffff;
	border-radius: 12px;
	padding: 12px 14px;
	margin-bottom: 8px;
}

.recent-market {
	font-size: 14px;
	font-weight: 600;
	color: #1f2937;
}

.recent-time {
	font-size: 11px;
	color: #9ca3af;
	margin-top: 3px;
}

.recent-right {
	text-align: right;
}

.recent-amount {
	font-size: 16px;
	font-weight: 700;
	color: #1f2937;
	font-variant-numeric: tabular-nums;
}

.status-chip {
	display: inline-block;
	margin-top: 4px;
	font-size: 11px;
	font-weight: 600;
	padding: 2px 7px;
	border-radius: 8px;
}
</style>
