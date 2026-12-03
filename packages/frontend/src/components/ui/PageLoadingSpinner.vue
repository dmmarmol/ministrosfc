<script setup lang="ts">
import { usePageNavigationLoading } from "~/composables/usePageNavigationLoading";

/**
 * Page-level loading indicator for route changes (spec 037). Mounted once in app.vue, outside
 * the layouts, so public and admin pages both get it. The status region stays in the DOM so
 * screen readers announce the label when it appears; the label is visible text, so progress is
 * never communicated by animation alone. `sheet-portal` carries the sheet tokens to this spot.
 */
const { t } = useI18n();
const { isLoading } = usePageNavigationLoading();
</script>

<template>
  <div
    role="status"
    aria-live="polite"
    class="sheet-portal pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center"
  >
    <div
      v-if="isLoading"
      class="flex items-center gap-2 border-[3px] border-[var(--sheet-ink)] bg-[var(--sheet-paper)] px-3 py-2 text-[var(--sheet-ink)]"
    >
      <UiSpinner :size="16" />
      <span class="sheet-label text-xs">{{ t("loading.cargandoPagina") }}</span>
    </div>
  </div>
</template>
