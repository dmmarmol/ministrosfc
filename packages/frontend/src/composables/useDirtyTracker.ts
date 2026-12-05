import { computed, ref } from "vue";

/**
 * Tells whether a form holds changes nobody saved yet: `dirty` is true while
 * the current `snapshot()` differs from the baseline taken when the tracker was
 * created. Call `rebase()` whenever the form is (re)loaded from the server, so
 * the freshly loaded values count as clean.
 *
 * `snapshot` must return plain JSON-friendly data (read the reactive state
 * inside it so `dirty` stays reactive). Pairs with `useUnsavedChangesGuard`.
 */
export function useDirtyTracker(snapshot: () => unknown) {
  const serialize = () => JSON.stringify(snapshot());
  const baseline = ref(serialize());

  const dirty = computed(() => serialize() !== baseline.value);

  function rebase() {
    baseline.value = serialize();
  }

  return { dirty, rebase };
}
