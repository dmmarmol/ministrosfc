import {
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  type MaybeRefOrGetter,
} from "vue";
import { onBeforeRouteLeave } from "vue-router";

export interface UnsavedChangesGuard {
  /** The confirmation modal is showing. Bind it to `UiUnsavedChangesModal`. */
  open: ReturnType<typeof ref<boolean>>;
  /** The user chose to leave and lose the changes. */
  leave: () => void;
  /** The user chose to keep editing. */
  stay: () => void;
  /**
   * Call right before a navigation the page starts itself after saving (or
   * after deliberately discarding), so it is not intercepted.
   */
  allowLeave: () => void;
}

/**
 * Stops the user from leaving an edit screen with unsaved changes.
 *
 * - In-app navigation (links, back button, `router.push`) is held while
 *   `isDirty` is true and `open` shows the confirmation modal; the navigation
 *   continues only if the user picks `leave`.
 * - Closing or reloading the tab raises the browser's own confirmation.
 *
 * Usage on an admin page:
 *
 * ```ts
 * const guard = useUnsavedChangesGuard(dirty);
 * // after a successful save: guard.allowLeave(); await router.push(...)
 * ```
 * ```vue
 * <UiUnsavedChangesModal :guard="guard" />
 * ```
 *
 * Query-only changes on the same page (filters, paging) are not "leaving".
 */
export function useUnsavedChangesGuard(
  isDirty: MaybeRefOrGetter<boolean>,
): UnsavedChangesGuard {
  const open = ref(false);
  let decide: ((allowed: boolean) => void) | null = null;
  let bypass = false;

  const blocking = () => !bypass && toValue(isDirty);

  function settle(allowed: boolean) {
    const resolve = decide;
    decide = null;
    open.value = false;
    resolve?.(allowed);
  }

  onBeforeRouteLeave(() => {
    if (!blocking()) return true;
    // A second attempt while the modal is up replaces the first one.
    decide?.(false);
    open.value = true;
    return new Promise<boolean>((resolve) => {
      decide = resolve;
    });
  });

  const warnBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!blocking()) return;
    event.preventDefault();
    event.returnValue = "";
  };
  onMounted(() => window.addEventListener("beforeunload", warnBeforeUnload));
  onBeforeUnmount(() =>
    window.removeEventListener("beforeunload", warnBeforeUnload),
  );

  return {
    open,
    leave: () => settle(true),
    stay: () => settle(false),
    allowLeave: () => {
      bypass = true;
    },
  };
}
