<script setup lang="ts">
/**
 * Loading spinner for the sheet world. Decorative: pair it with a visible or role="status"
 * text. Colors come from --sheet-* tokens (see .sheet-spinner in sheet.css).
 */
withDefaults(defineProps<{ size?: number }>(), { size: 20 });
</script>

<template>
  <span
    class="sheet-spinner"
    aria-hidden="true"
    :style="{ width: `${size}px`, height: `${size}px` }"
  />
</template>
