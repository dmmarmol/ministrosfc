<script setup lang="ts">
/**
 * The club crest. Single source for the logo: the sheet header and the match
 * ticket both render this component, so swapping in logo.png later means
 * editing only this file.
 */
withDefaults(defineProps<{ size?: number }>(), { size: 36 });
</script>

<template>
  <span
    class="grid shrink-0 place-items-center rounded-full bg-[var(--sheet-ink)] text-[var(--sheet-paper)] shadow-[inset_0_0_0_3px_var(--sheet-ink),inset_0_0_0_4px_var(--sheet-paper)]"
    :style="{ width: `${size}px`, height: `${size}px` }"
    aria-hidden="true"
  >
    <span class="sheet-display" :style="{ fontSize: `${size * 0.44}px` }">M</span>
  </span>
</template>
