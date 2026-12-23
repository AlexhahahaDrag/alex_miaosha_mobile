<template>
	<van-uploader
		v-model="fileList"
		multiple
		:max-count="1"
	></van-uploader>
</template>

<script setup lang="ts">
import type { UploaderFileListItem } from 'vant';

const fileList = ref<UploaderFileListItem[]>([]);
</script>
