<template>
  <div v-if="loading" class="rounded-2xl border border-gray-200 bg-surface p-6">
    <p class="flex items-center gap-2 text-sm text-gray-500" role="status">
      <UiSpinner :size="16" />
      {{ loadingMessage }}
    </p>
  </div>

  <div
    v-else-if="!data"
    class="rounded-2xl border border-gray-200 bg-surface p-6"
  >
    <p class="text-sm text-gray-500">{{ emptyMessage }}</p>
  </div>
</template>
<script setup lang="ts">
defineProps<{
  loading: boolean;
  data: any;
  loadingMessage: string;
  emptyMessage: string;
}>();
</script>
