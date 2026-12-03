import { onScopeDispose } from "vue";

/** A navigation that finishes sooner than this never shows the bar (no flash). */
export const LOADING_DELAY_MS = 200;
/** The bar is never left on screen longer than this, whatever happens. */
export const LOADING_SAFETY_MS = 15_000;

/** Shared flag (one for the whole app): the loading bar reads it, `usePageNavigationLoading` writes it. */
export function usePageLoadingFlag() {
  return useState<boolean>("page-navigation-loading", () => false);
}

/**
 * Tracks whether a page change is in progress (spec 037). Call once, in app.vue. Starts, after a short delay, when a navigation
 * moves to a different `path`; query-only and hash-only changes (filters) never start it. Ends
 * when the new page has finished rendering (`page:finish`), when the navigation fails or is
 * cancelled, or after a safety timeout. Only observes the route; it never writes to it.
 */
export function usePageNavigationLoading() {
  const isLoading = usePageLoadingFlag();
  if (import.meta.server) return { isLoading };

  const router = useRouter();
  const nuxtApp = useNuxtApp();
  let delayTimer: ReturnType<typeof setTimeout> | undefined;
  let safetyTimer: ReturnType<typeof setTimeout> | undefined;

  function clear() {
    clearTimeout(delayTimer);
    clearTimeout(safetyTimer);
    isLoading.value = false;
  }

  function start() {
    clear();
    delayTimer = setTimeout(() => {
      isLoading.value = true;
    }, LOADING_DELAY_MS);
    safetyTimer = setTimeout(clear, LOADING_SAFETY_MS);
  }

  const stops = [
    router.beforeEach((to, from) => {
      if (to.path !== from.path) start();
    }),
    router.afterEach((_to, _from, failure) => {
      if (failure) clear();
    }),
    router.onError(clear),
    nuxtApp.hook("page:finish", clear),
  ];

  onScopeDispose(() => {
    stops.forEach((stop) => stop());
    clear();
  });

  return { isLoading };
}
