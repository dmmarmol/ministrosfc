<script setup lang="ts">
/**
 * The club crest. Single source for the logo: the sheet header and the match
 * ticket both render this component, so swapping the logo image means
 * replacing `public/images/ministrosfc_logo.jpeg` or editing only this file.
 * Decorative: the surrounding link or heading already names the club.
 */
withDefaults(defineProps<{ size?: number }>(), { size: 36 });
</script>

<template>
  <img
    src="/images/ministrosfc_logo.jpeg"
    alt=""
    aria-hidden="true"
    class="block shrink-0 rounded-full bg-[var(--sheet-ink)] object-cover"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :width="size"
    :height="size"
  />
</template>
