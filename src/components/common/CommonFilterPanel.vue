<template>
	<section
		v-show="show"
		class="common-filter-panel"
	>
		<div class="filter-sections-scroll">
			<div
				v-for="section in sections"
				:key="section.key"
				class="filter-section"
			>
				<div class="filter-label">
					{{ section.label }}
				</div>
				<div
					class="chip-group"
					:style="{
						gridTemplateColumns: `repeat(${section.columns || 4}, minmax(0, 1fr))`,
					}"
				>
					<button
						v-for="option in section.options"
						:key="`${section.key}-${option.value}`"
						type="button"
						:class="['chip', { 'chip--active': isSelected(section, option.value) }]"
						@click="onSelect(section, option.value)"
					>
						{{ option.text || option.label }}
					</button>
				</div>
			</div>
		</div>

		<div class="filter-actions">
			<slot name="actions">
				<button
					type="button"
					class="action-btn action-btn--reset"
					@click="$emit('reset')"
				>
					重置
				</button>
				<button
					type="button"
					class="action-btn action-btn--submit"
					@click="$emit('submit')"
				>
					确认
				</button>
			</slot>
		</div>
	</section>
</template>

<script setup lang="ts">
export interface FilterOption {
	text?: string;
	label?: string;
	value: unknown;
}

export interface FilterSection {
	label: string;
	icon?: string;
	key: string;
	columns?: number;
	options: FilterOption[];
}

const props = defineProps<{
	show: boolean;
	sections: FilterSection[];
	modelValue: Record<string, unknown>;
	activeMap?: Record<string, unknown>; // 专门用于处理类似 activeTimePreset 这种不直接在 modelValue 中的状态
}>();

const emit = defineEmits(['update:modelValue', 'select', 'reset', 'submit']);

// 判断选项是否处于激活状态
const isSelected = (section: FilterSection, value: unknown) => {
	// 1. 如果存在外部指定的 activeMap 映射，优先使用
	if (props.activeMap && section.key in props.activeMap) {
		return props.activeMap[section.key] === value;
	}

	// 2. 默认对比 modelValue 中的值（兼容 undefined/null 匹配「全部」空字符串）
	const current = props.modelValue[section.key];

	if ((current === undefined || current === null || current === '') && value === '') {
		return true;
	}

	// 处理类型不匹配的情况（例如外部的值是数字，但 option 的 value 是字符串）
	if (typeof current === 'number' && typeof value === 'string') {
		return String(current) === value;
	}

	return current === value;
};

// 选择操作，向外抛出自定义事件
const onSelect = (section: FilterSection, value: unknown) => {
	emit('select', { key: section.key, value });
};
</script>

<style scoped lang="less">
.common-filter-panel {
	display: flex;
	flex-direction: column;
	flex-shrink: 1;
	min-height: 0;
	max-height: min(56vh, calc(100vh - 230px));
	margin: 8px 16px 8px;
	padding: 16px 10px 16px 16px;
	background: #ffffff;
	border-radius: 16px;
	border: 1px solid #e7eaf0;
	box-shadow: none;
	overflow: hidden;

	@supports (height: 100dvh) {
		max-height: min(56dvh, calc(100dvh - 230px));
	}
}

.filter-sections-scroll {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	overflow-x: hidden;
	padding-right: 6px;
	-webkit-overflow-scrolling: touch;
	overscroll-behavior: contain;
	scrollbar-width: thin;
	scrollbar-color: #cbd5e1 #f8fafc;

	&::-webkit-scrollbar {
		width: 5px;
	}

	&::-webkit-scrollbar-track {
		background: #f8fafc;
		border-radius: 999px;
	}

	&::-webkit-scrollbar-thumb {
		background: #cbd5e1;
		border-radius: 999px;
	}

	&::-webkit-scrollbar-thumb:hover,
	&::-webkit-scrollbar-thumb:active {
		background: #94a3b8;
	}
}

.filter-section {
	& + .filter-section {
		margin-top: 14px;
	}
}

.filter-label {
	display: flex;
	align-items: center;
	margin-bottom: 8px;
	font-size: 13px;
	font-weight: 600;
	color: #374151;
}

.chip-group {
	display: grid;
	gap: 8px;
}

.chip {
	height: 36px;
	border: 1px solid #e7eaf0;
	background: #f6f7fb;
	border-radius: 10px;
	padding: 0 6px;
	font-size: 12px;
	font-weight: 500;
	line-height: 1;
	color: #4b5563;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	transition:
		color 0.16s ease,
		background-color 0.16s ease,
		border-color 0.16s ease;
	cursor: pointer;

	&--active {
		color: #ffffff;
		background: #5b5bd6;
		border-color: #5b5bd6;
		font-weight: 600;
	}
}

.filter-actions {
	flex-shrink: 0;
	display: grid;
	grid-template-columns: 96px 1fr;
	gap: 12px;
	margin-top: 16px;
	padding-top: 12px;
	padding-right: 6px;
	border-top: 1px solid #eef0f5;
}

.action-btn {
	height: 44px;
	border-radius: 12px;
	font-size: 14px;
	font-weight: 600;
	cursor: pointer;
	transition:
		background-color 0.16s ease,
		transform 0.12s ease;

	&:active {
		transform: scale(0.98);
	}

	&--reset {
		background: #ffffff;
		color: #4b5563;
		border: 1px solid #e7eaf0;

		&:active {
			background: #f6f7fb;
		}
	}

	&--submit {
		background: #5b5bd6;
		color: #ffffff;
		border: 1px solid #5b5bd6;

		&:active {
			background: #4f4fc4;
		}
	}
}
</style>
