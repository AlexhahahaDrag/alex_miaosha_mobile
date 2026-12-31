<template>
	<div class="card-panel">
		<div class="panel-header">
			<span class="panel-title">超市购物卡</span>
			<button
				type="button"
				class="add-btn"
				data-testid="receipt-card-add"
				@click="openCreate"
			>
				+ 新建
			</button>
		</div>

		<div
			v-if="!cardList.length"
			class="empty-hint"
		>
			暂无超市卡，点击右上角新建
		</div>

		<template v-else>
			<div class="card-scroll">
				<div
					v-for="(card, index) in storeCards"
					:key="card.id || card.marketName"
					class="market-card"
					:class="{ active: activeCardIndex === index }"
					:data-testid="`receipt-market-card-${index}`"
					@click="switchCard(index)"
				>
					<div class="card-market">{{ card.marketName }}</div>
					<div class="card-balance">{{ formatMoney(card.currentBalance) }}</div>
					<div class="card-sub">
						{{ lastTxnHint(card.id) || '暂无消费记录' }}
					</div>
				</div>
			</div>

			<div
				v-if="activeCard"
				class="action-row"
			>
				<button
					type="button"
					class="action-btn recharge"
					data-testid="receipt-card-recharge"
					@click="openAmountDialog('recharge')"
				>
					充值
				</button>
				<button
					type="button"
					class="action-btn adjust"
					data-testid="receipt-card-adjust"
					@click="openAmountDialog('adjust')"
				>
					校正余额
				</button>
			</div>

			<div class="section-title">流水（{{ activeCard?.marketName || '' }}）</div>
			<div
				v-if="!txns.length"
				class="empty-hint"
			>
				暂无流水
			</div>
			<div
				v-for="txn in txns"
				:key="txn.id"
				class="txn-row"
				:data-testid="`receipt-txn-${txn.id}`"
			>
				<div>
					<div class="txn-type">{{ TXN_TYPE_LABEL[txn.txnType || ''] || txn.txnType }}</div>
					<div class="txn-time">{{ formatTime(txn.txnTime, dataTimeFormat) }}</div>
				</div>
				<div class="txn-right">
					<div
						class="txn-amount"
						:class="txnClass(txn.txnType)"
					>
						{{ formatSignedMoney(txn.amount) }}
					</div>
					<div class="txn-balance">余额 {{ formatMoney(txn.balanceAfter) }}</div>
				</div>
			</div>

			<div
				v-if="cashCards.length"
				class="cash-section"
			>
				<div class="section-title">现金超市 · 无卡</div>
				<div
					v-for="card in cashCards"
					:key="card.id || card.marketName"
					class="cash-card"
					:data-testid="`receipt-cash-card-${card.id}`"
				>
					{{ card.marketName }}
					<span>只记价比价，不扣卡</span>
				</div>
			</div>
		</template>

		<!-- 新建超市卡 -->
		<van-popup
			v-model:show="createVisible"
			position="bottom"
			round
			:style="{ height: '60vh' }"
		>
			<div class="dialog-panel">
				<div class="panel-header">
					<span class="panel-title">新建超市</span>
					<van-icon
						name="cross"
						size="20"
						@click="createVisible = false"
					/>
				</div>
				<van-field
					v-model="createForm.marketName"
					label="超市名"
					placeholder="如：永辉超市"
					data-testid="receipt-card-create-name"
				/>
				<van-field
					v-model="createForm.aliases"
					label="别名"
					placeholder="逗号分隔，防跨卡重复"
					data-testid="receipt-card-create-aliases"
				/>
				<van-field
					name="hasCard"
					label="卡类型"
				>
					<template #input>
						<van-radio-group
							v-model="createForm.hasCard"
							direction="horizontal"
							data-testid="receipt-card-create-type"
						>
							<van-radio :name="1">有储值卡</van-radio>
							<van-radio :name="0">现金超市</van-radio>
						</van-radio-group>
					</template>
				</van-field>
				<van-field
					v-if="createForm.hasCard === 1"
					v-model="createForm.amount"
					type="number"
					label="初始余额"
					placeholder="0.00"
					data-testid="receipt-card-create-amount"
				/>
				<button
					type="button"
					class="save-btn"
					data-testid="receipt-card-create-submit"
					@click="submitCreate"
				>
					保存
				</button>
			</div>
		</van-popup>

		<!-- 充值 / 校正 -->
		<van-popup
			v-model:show="amountVisible"
			position="bottom"
			round
			:style="{ height: '40vh' }"
		>
			<div class="dialog-panel">
				<div class="panel-header">
					<span class="panel-title">
						{{ amountMode === 'recharge' ? '超市卡充值' : '余额校正' }}
					</span>
					<van-icon
						name="cross"
						size="20"
						@click="amountVisible = false"
					/>
				</div>
				<van-field
					v-model="amountForm.amount"
					type="number"
					:label="amountMode === 'recharge' ? '充值金额' : '校正后目标余额'"
					placeholder="0.00"
					data-testid="receipt-card-amount-input"
				/>
				<van-field
					v-model="amountForm.remark"
					label="备注"
					placeholder="可选"
				/>
				<button
					type="button"
					class="save-btn"
					data-testid="receipt-card-amount-submit"
					@click="submitAmount"
				>
					确认
				</button>
			</div>
		</van-popup>
	</div>
</template>

<script setup lang="ts">
import { showFailToast, showToast } from 'vant';
import { formatTime, dataTimeFormat } from '@/utils/dayjs';
import { triggerHaptic } from '@/utils/haptics';
import { TXN_TYPE_LABEL, type MarketCardData, type MarketCardTxnData } from '@/views/selfFinance/receiptCompare/config';
import {
	adjustMarketCard,
	createMarketCard,
	getMarketCardTxns,
	rechargeMarketCard,
} from '@/views/selfFinance/receiptCompare/api';
import { formatMoney, formatSignedMoney } from '@/views/selfFinance/receiptCompare/utils/receiptUtils';

interface Props {
	cards: MarketCardData[];
}

const props = defineProps<Props>();
const emit = defineEmits<{
	(e: 'changed'): void;
}>();

const activeCardIndex = ref<number>(0);
const txns = ref<MarketCardTxnData[]>([]);
const txnMap = ref<Record<string, MarketCardTxnData[]>>({});

const storeCards = computed(() => props.cards.filter((card) => card.hasCard !== 0));
const cashCards = computed(() => props.cards.filter((card) => card.hasCard === 0));
const activeCard = computed(() => storeCards.value[activeCardIndex.value] || null);

const createVisible = ref<boolean>(false);
const createForm = ref({ marketName: '', aliases: '', hasCard: 1, amount: '' });

const amountVisible = ref<boolean>(false);
const amountMode = ref<'recharge' | 'adjust'>('recharge');
const amountForm = ref({ amount: '', remark: '' });

const lastTxnHint = (cardId?: string): string => {
	const list = cardId ? txnMap.value[String(cardId)] || [] : [];
	const latest = list.find((t) => t.txnType === 'CONSUME');
	return latest ? `上次消费 ${formatMoney(latest.amount)}` : '';
};

const txnClass = (txnType?: string): string => {
	if (txnType === 'CONSUME') return 'minus';
	if (txnType === 'REVERSE' || txnType === 'RECHARGE') return 'plus';
	return 'neutral';
};

const loadTxns = async (cardId: string) => {
	if (!cardId) {
		txns.value = [];
		return;
	}
	if (txnMap.value[cardId]) {
		txns.value = txnMap.value[cardId];
		return;
	}
	try {
		const { code, data } = await getMarketCardTxns(cardId);
		if (String(code) === '200') {
			const list = data || [];
			txnMap.value = { ...txnMap.value, [cardId]: list };
			if (String(activeCard.value?.id) === cardId) {
				txns.value = list;
			}
		}
	} catch {
		txns.value = [];
	}
};

watch(
	() => props.cards,
	(cards) => {
		if (activeCardIndex.value >= storeCards.value.length) {
			activeCardIndex.value = 0;
		}
		const card = storeCards.value[activeCardIndex.value];
		if (card?.id) {
			void loadTxns(String(card.id));
		} else {
			txns.value = [];
		}
		if (cards.length >= 0 && !cards.length) {
			txnMap.value = {};
		}
	},
	{ immediate: true, deep: true },
);

const switchCard = async (index: number) => {
	activeCardIndex.value = index;
	triggerHaptic('selection');
	const card = storeCards.value[index];
	if (card?.id) {
		await loadTxns(String(card.id));
	}
};

const openCreate = () => {
	createForm.value = { marketName: '', aliases: '', hasCard: 1, amount: '' };
	createVisible.value = true;
	triggerHaptic('light');
};

const submitCreate = async () => {
	const name = createForm.value.marketName.trim();
	if (!name) {
		showFailToast('请输入超市名');
		return;
	}
	const { code, message } = await createMarketCard({
		marketName: name,
		aliases: createForm.value.aliases.trim() || undefined,
		hasCard: createForm.value.hasCard,
		amount: createForm.value.hasCard === 1 ? createForm.value.amount || '0' : undefined,
	});
	if (String(code) === '200') {
		triggerHaptic('success');
		showToast('已新建超市');
		createVisible.value = false;
		txnMap.value = {};
		emit('changed');
	} else {
		showFailToast(message || '新建失败');
	}
};

const openAmountDialog = (mode: 'recharge' | 'adjust') => {
	amountMode.value = mode;
	amountForm.value = { amount: '', remark: '' };
	amountVisible.value = true;
	triggerHaptic('light');
};

const submitAmount = async () => {
	const cardId = activeCard.value?.id;
	if (!cardId || !amountForm.value.amount) {
		showFailToast('请输入金额');
		return;
	}
	const api = amountMode.value === 'recharge' ? rechargeMarketCard : adjustMarketCard;
	const { code, message } = await api(String(cardId), amountForm.value.amount, amountForm.value.remark || undefined);
	if (String(code) === '200') {
		triggerHaptic('success');
		showToast(amountMode.value === 'recharge' ? '充值成功' : '余额已校正');
		amountVisible.value = false;
		const { data } = await getMarketCardTxns(String(cardId));
		if (data) txnMap.value = { ...txnMap.value, [String(cardId)]: data };
		txns.value = txnMap.value[String(cardId)] || [];
		emit('changed');
	} else {
		showFailToast(message || '操作失败');
	}
};

defineExpose({ openCreate });
</script>

<style lang="less" scoped>
.card-panel {
	padding: 12px 14px 20px;
}

.panel-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 10px;
}

.panel-title {
	font-size: 16px;
	font-weight: 700;
	color: #1f2937;
}

.add-btn {
	border: none;
	border-radius: 14px;
	background: #eef2ff;
	color: #4f46e5;
	font-size: 12px;
	font-weight: 700;
	padding: 6px 10px;
}

.empty-hint {
	text-align: center;
	font-size: 13px;
	color: #9ca3af;
	padding: 20px 0;
}

.card-scroll {
	display: flex;
	gap: 10px;
	overflow-x: auto;
	padding-bottom: 6px;
}

.market-card {
	flex: none;
	width: 220px;
	height: 112px;
	border-radius: 16px;
	padding: 14px;
	background: linear-gradient(135deg, #4f46e5, #818cf8);
	color: #ffffff;
	box-sizing: border-box;
	opacity: 0.72;
	transition: all 0.2s ease;

	&.active {
		opacity: 1;
		box-shadow: 0 8px 20px rgba(79, 70, 229, 0.28);
	}
}

.card-market {
	font-size: 15px;
	font-weight: 700;
}

.card-balance {
	font-size: 24px;
	font-weight: 800;
	margin: 10px 0 6px;
	font-variant-numeric: tabular-nums;
}

.card-sub {
	font-size: 11px;
	opacity: 0.85;
}

.action-row {
	display: flex;
	gap: 10px;
	margin: 12px 0;
}

.action-btn {
	flex: 1;
	height: 40px;
	border: none;
	border-radius: 12px;
	font-size: 14px;
	font-weight: 700;

	&.recharge {
		background: #dcfce7;
		color: #15803d;
	}

	&.adjust {
		background: #eef2ff;
		color: #4f46e5;
	}
}

.section-title {
	font-size: 14px;
	font-weight: 700;
	color: #1f2937;
	margin: 14px 2px 8px;
}

.txn-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	background: #ffffff;
	border-radius: 12px;
	padding: 10px 12px;
	margin-bottom: 6px;
}

.txn-type {
	font-size: 13px;
	font-weight: 600;
	color: #1f2937;
}

.txn-time {
	font-size: 11px;
	color: #9ca3af;
	margin-top: 3px;
}

.txn-right {
	text-align: right;
}

.txn-amount {
	font-size: 15px;
	font-weight: 700;
	font-variant-numeric: tabular-nums;

	&.minus {
		color: #b91c1c;
	}

	&.plus {
		color: #15803d;
	}

	&.neutral {
		color: #4f46e5;
	}
}

.txn-balance {
	font-size: 11px;
	color: #9ca3af;
}

.cash-card {
	display: flex;
	justify-content: space-between;
	background: #f3f4f6;
	color: #4b5563;
	border-radius: 12px;
	padding: 12px;
	margin-bottom: 6px;
	font-size: 13px;
	font-weight: 600;

	span {
		font-size: 11px;
		font-weight: 400;
		color: #9ca3af;
	}
}

.dialog-panel {
	padding: 14px 16px 20px;
}

.save-btn {
	width: 100%;
	height: 42px;
	margin-top: 14px;
	border: none;
	border-radius: 12px;
	background: linear-gradient(135deg, #4f46e5, #6366f1);
	color: #ffffff;
	font-size: 14px;
	font-weight: 700;
}
</style>
