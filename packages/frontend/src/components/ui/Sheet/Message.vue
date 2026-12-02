<script setup lang="ts">
import UiSpinner from "../Spinner.vue";

/**
 * Loading or empty state line shown in place of a list. The loading tone shows a spinner
 * before the text. Spacing comes from the caller.
 */
withDefaults(defineProps<{ tone?: "loading" | "empty" }>(), { tone: "loading" });
</script>

<template>
  <p
    :class="tone === 'empty' ? 'text-lg' : 'flex items-center gap-3'"
    :role="tone === 'loading' ? 'status' : undefined"
  >
    <UiSpinner v-if="tone === 'loading'" />
    <span><slot /></span>
  </p>
</template>
