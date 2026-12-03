<script setup lang="ts">
import { onScopeDispose, ref, watch } from "vue";
import { usePageLoadingFlag } from "~/composables/usePageNavigationLoading";

/**
 * Page-level loading bar for route changes (spec 037), in the style of YouTube's: a thin blue bar
 * under the navigation header that fills from left to right, slows down near the end and jumps to
 * full when the page is ready, then fades out. It sits in a zero-height sticky strip, so it stays
 * visible at the top of the viewport after the header has scrolled away. The status region is
 * always in the DOM so screen readers announce the label when loading starts.
 */
const { t } = useI18n();
const loading = usePageLoadingFlag();

/** How far the bar creeps while waiting; it only reaches 100% when the page is ready. */
const CREEP_WIDTH = 85;

/** Each phase has its own transition: snap back (none), creep slowly, finish quickly then fade. */
const TRANSITIONS = {
  snap: "none",
  creep: "width 8000ms cubic-bezier(0.1, 0.7, 0.2, 1), opacity 100ms linear",
  finish: "width 200ms ease-out, opacity 300ms ease-out",
} as const;

const width = ref(0);
const opacity = ref(0);
const transition = ref<string>(TRANSITIONS.snap);
let timers: ReturnType<typeof setTimeout>[] = [];

function later(ms: number, fn: () => void) {
  timers.push(setTimeout(fn, ms));
}
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

watch(
  loading,
  (on, was) => {
    clearTimers();
    if (on) {
      // Snap back to the left edge without animating, then let the slow creep start from there.
      transition.value = TRANSITIONS.snap;
      width.value = 0;
      opacity.value = 1;
      later(20, () => {
        transition.value = TRANSITIONS.creep;
        width.value = CREEP_WIDTH;
      });
    } else if (was) {
      transition.value = TRANSITIONS.finish;
      width.value = 100;
      later(250, () => (opacity.value = 0));
      later(650, () => {
        transition.value = TRANSITIONS.snap;
        width.value = 0;
      });
    }
  },
  { immediate: true },
);

onScopeDispose(clearTimers);
</script>

<template>
  <div
    role="status"
    aria-live="polite"
    data-testid="page-loading-bar"
    class="pointer-events-none sticky top-0 z-50 h-0"
  >
    <span class="sr-only">{{ loading ? t("loading.cargandoPagina") : "" }}</span>
    <div
      aria-hidden="true"
      class="absolute inset-x-0 top-0 h-[3px] bg-[var(--sheet-blue)] motion-reduce:!transition-none"
      :class="loading ? 'motion-reduce:!w-full' : ''"
      :style="{ width: `${width}%`, opacity, transition }"
    />
  </div>
</template>
