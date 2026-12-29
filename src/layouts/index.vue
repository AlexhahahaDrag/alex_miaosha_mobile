<template>
	<div class="layout-container">
		<!-- 全局NavBar -->
		<nav-bar
			v-if="navBarInfo.visible"
			:info="navBarInfo"
			@click-right="handleRightClick"
		/>

		<!-- 页面内容 -->
		<div
			class="content-container"
			:class="{
				'with-tabbar': tabBarInfo.visible,
			}"
		>
			<router-view />
		</div>

		<!-- 全局TabBar -->
		<tab-bar
			v-if="tabBarInfo.visible"
			v-bind="tabBarInfo"
		/>
	</div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { useNavBarStore } from '@/store/modules/navbar';
import { useTabBarStore } from '@/store/modules/tabbar';

const navBarStore = useNavBarStore();
const tabBarStore = useTabBarStore();
const { getNavBarInfo: navBarInfo, getRightClickHandler } = storeToRefs(navBarStore);
const { getTabBarInfo: tabBarInfo } = storeToRefs(tabBarStore);

const handleRightClick = () => {
	const handler = getRightClickHandler.value;
	if (handler) {
		handler();
	}
};
</script>

<style scoped>
.layout-container {
	height: 100vh;
	height: 100dvh;
	display: flex;
	flex-direction: column;
	overflow: hidden;
}

.content-container {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	box-sizing: border-box;
	-webkit-overflow-scrolling: touch;
}

.content-container.with-tabbar {
	/* TabBar 固定在底部，预留 TabBar 高度(50px) + 安全区，避免底部内容被遮挡 */
	padding-bottom: calc(50px + env(safe-area-inset-bottom));
}
</style>
