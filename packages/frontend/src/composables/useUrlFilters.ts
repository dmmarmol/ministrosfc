import { computed, type ComputedRef, type WritableComputedRef } from "vue";
import { useQueryParams } from "~/composables/useQueryParams";
import {
  resolveFilterDefault,
  useUrlFilter,
  type UrlFilterOptions,
} from "~/composables/useUrlFilter";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type UrlFilterDefinitions = Record<string, UrlFilterOptions<any>>;

type FilterValue<O> = O extends UrlFilterOptions<infer T> ? T : string;

export interface UseUrlFiltersOptions {
  /** Name of the page param to drop whenever an owned filter changes. */
  resetPage?: string;
}

/**
 * A group of URL-synced filters. The key of each definition is both the
 * filter id and its query param name.
 */
export function useUrlFilters<D extends UrlFilterDefinitions>(
  definitions: D,
  options: UseUrlFiltersOptions = {},
) {
  const qp = useQueryParams();
  const ids = Object.keys(definitions) as (keyof D & string)[];

  const filters = {} as {
    [K in keyof D]: WritableComputedRef<FilterValue<D[K]>>;
  };
  const resolved: Partial<Record<string, UrlFilterOptions<string>>> = {};
  for (const id of ids) {
    const definition = definitions[id] as UrlFilterOptions<string>;
    resolved[id] = definition;
    filters[id] = useUrlFilter<string>(id, {
      ...definition,
      resetsPage: options.resetPage ? true : definition.resetsPage,
      pageParam: options.resetPage ?? definition.pageParam,
    }) as (typeof filters)[typeof id];
  }

  function isActive(id: keyof D & string): boolean {
    return (
      filters[id].value !== resolveFilterDefault(resolved[id] as UrlFilterOptions<string>)
    );
  }

  const query: ComputedRef<Record<string, string>> = computed(() => {
    const out: Record<string, string> = {};
    for (const id of ids) {
      if (isActive(id)) out[id] = filters[id].value;
    }
    return out;
  });

  const activeCount = computed(() => ids.filter(isActive).length);

  async function reset() {
    const patch: Record<string, string> = {};
    for (const id of ids) patch[id] = "";
    if (options.resetPage) patch[options.resetPage] = "";
    await qp.setMany(patch, { replace: false });
  }

  return { filters, query, activeCount, reset };
}
