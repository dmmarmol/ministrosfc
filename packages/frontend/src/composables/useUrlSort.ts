import { computed, type WritableComputedRef } from "vue";
import { useQueryParams } from "~/composables/useQueryParams";
import { useUrlFilter } from "~/composables/useUrlFilter";

export interface UrlSort<Id extends string> {
  id: Id;
  desc: boolean;
}

/**
 * Table column sort in the URL (`sort` = column id, `order` = asc | desc).
 * The default sort is never written. Shape matches Nuxt UI's `v-model:sorting`.
 * Both params go out in a single navigation.
 */
export function useUrlSort<Id extends string>(
  columns: readonly Id[],
  defaultSort: UrlSort<Id>,
): WritableComputedRef<UrlSort<Id>[]> {
  const qp = useQueryParams();
  const defaultOrder = defaultSort.desc ? "desc" : "asc";

  const sort = useUrlFilter<string>("sort", {
    kind: "enum",
    allowed: columns,
    defaultValue: defaultSort.id,
  });
  const order = useUrlFilter<string>("order", {
    kind: "enum",
    allowed: ["asc", "desc"],
    defaultValue: defaultOrder,
  });

  return computed<UrlSort<Id>[]>({
    get: () => [{ id: sort.value as Id, desc: order.value === "desc" }],
    set: (next) => {
      const first = next[0] ?? defaultSort;
      const nextOrder = first.desc ? "desc" : "asc";
      void qp.setMany(
        {
          sort: first.id === defaultSort.id ? "" : first.id,
          order: nextOrder === defaultOrder ? "" : nextOrder,
        },
        { replace: false },
      );
    },
  });
}
