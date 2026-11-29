import { computed, type ComputedRef, type WritableComputedRef } from "vue";
import { useQueryParams } from "~/composables/useQueryParams";
import {
  resolveFilterDefault,
  useUrlFilter,
  type UrlFilterOptions,
} from "~/composables/useUrlFilter";

export type UrlFilterDefinitions = Record<string, UrlFilterOptions<string>>;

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

  const filters = {} as { [K in keyof D]: WritableComputedRef<string> };
  for (const id of ids) {
    filters[id] = useUrlFilter(id, {
      ...definitions[id],
      resetsPage: options.resetPage ? true : definitions[id].resetsPage,
      pageParam: options.resetPage ?? definitions[id].pageParam,
    });
  }

  function isActive(id: keyof D & string): boolean {
    return filters[id].value !== resolveFilterDefault(definitions[id]);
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
