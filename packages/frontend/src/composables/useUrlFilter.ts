import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type WritableComputedRef,
} from "vue";
import { useQueryParams } from "~/composables/useQueryParams";
import {
  normalizeFilterText,
  serializeFilterValue,
} from "~/utils/urlFilters";

export type UrlFilterKind = "text" | "enum" | "id";

export interface UrlFilterOptions<T extends string = string> {
  kind: UrlFilterKind;
  /** Used when the param is absent. May depend on the viewer. Never written to the URL. */
  defaultValue?: MaybeRefOrGetter<T>;
  /** The "all" option. When no `defaultValue` is given it is the default. */
  allValue?: T;
  /**
   * Option set. `enum`: closed set. `id`: options that load asynchronously;
   * `undefined` means "not loaded yet" and the raw URL value is held.
   */
  allowed?: MaybeRefOrGetter<readonly T[] | undefined>;
  /** When false the param is ignored on read and never written. */
  visibleWhen?: MaybeRefOrGetter<boolean>;
  /** Text only. Default 300 ms. */
  debounceMs?: number;
  /** Drop `pageParam` from the URL in the same navigation as a change. */
  resetsPage?: boolean;
  /** Name of the page param, default `page`. */
  pageParam?: string;
}

const DEFAULT_DEBOUNCE_MS = 300;

/** Declares a filter with its value type, e.g. `defineUrlFilter<GameStatus | "ALL">({...})`. */
export function defineUrlFilter<T extends string>(
  options: UrlFilterOptions<T>,
): UrlFilterOptions<T> {
  return options;
}

/** The filter's current default: explicit default, else its "all" value, else "". */
export function resolveFilterDefault<T extends string>(
  options: Pick<UrlFilterOptions<T>, "defaultValue" | "allValue">,
): string {
  return (toValue(options.defaultValue) as string | undefined) ?? options.allValue ?? "";
}

/**
 * Binds one filter control to one URL query param (spec 024).
 *
 * The URL is the only store: the getter reads it through `useQueryParams` and
 * the setter writes it through `useQueryParams`. The only transient state is
 * the text draft kept while a debounced write is pending.
 */
export function useUrlFilter<T extends string = string>(
  id: string,
  options: UrlFilterOptions<T>,
): WritableComputedRef<T> {
  const qp = useQueryParams();
  const debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
  const pageParam = options.pageParam ?? "page";

  const enabled = () => toValue(options.visibleWhen) ?? true;
  const defaultOf = (): string => resolveFilterDefault(options);
  const allowedOf = () => toValue(options.allowed) as readonly string[] | undefined;

  function isValid(raw: string): boolean {
    if (options.kind === "text") return true;
    const allowed = allowedOf();
    if (!allowed) return true; // id options still loading (or no set given): hold
    return allowed.includes(raw) || raw === options.allValue;
  }

  function isLoadingOptions(): boolean {
    return options.kind === "id" && allowedOf() === undefined;
  }

  const urlValue = computed<string>(() => {
    if (!enabled()) return defaultOf();
    const raw = qp.get(id);
    const value = options.kind === "text" ? normalizeFilterText(raw) : raw;
    if (!value) return defaultOf();
    if (isLoadingOptions()) return value;
    return isValid(value) ? value : defaultOf();
  });

  const draft = ref<string | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function write(value: string) {
    const out = serializeFilterValue(value, defaultOf());
    const replace = options.kind === "text";
    if (options.resetsPage) {
      await qp.setMany({ [id]: out, [pageParam]: "" }, { replace });
    } else {
      await qp.set(id, out, { replace });
    }
  }

  // Keep the URL canonical: drop invalid values and values equal to the default.
  if (import.meta.client) {
    watch(
      [() => qp.get(id), defaultOf, allowedOf, enabled],
      () => {
        if (!enabled()) return;
        const raw = qp.get(id);
        if (!raw) return;
        const value = options.kind === "text" ? normalizeFilterText(raw) : raw;
        const stale =
          !value ||
          value === defaultOf() ||
          (!isLoadingOptions() && !isValid(value));
        if (stale) void qp.set(id, "", { replace: true });
      },
      { immediate: true },
    );
  }

  // An external URL change (back/forward) wins over a stale draft.
  watch(
    () => qp.get(id),
    () => {
      if (timer === undefined) draft.value = null;
    },
  );

  if (getCurrentScope()) {
    onScopeDispose(() => {
      if (timer !== undefined) clearTimeout(timer);
    });
  }

  return computed<T>({
    get: () => ((draft.value ?? urlValue.value) as T),
    set: (input: T | null | undefined) => {
      if (!enabled()) return;
      // Selects may emit undefined/null when cleared.
      const value = (input ?? "") as T;
      if (options.kind === "text") {
        draft.value = value;
        if (timer !== undefined) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = undefined;
          void write(value).finally(() => {
            if (timer === undefined) draft.value = null;
          });
        }, debounceMs);
        return;
      }
      void write(value);
    },
  });
}
