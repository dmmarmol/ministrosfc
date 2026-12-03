import { computed } from "vue";

/**
 * Years that have at least one game of any status (scheduled ones included),
 * newest first. Backed by GET /api/v1/games/years (public, cached 5 min).
 *
 * Not the statistics years: those only list years with completed games.
 * Resolved during SSR so a `year` in the URL can be validated on first paint.
 */
export async function useGameYears() {
  const { $api } = useNuxtApp();

  const { data } = await useAsyncData("schedule-years", () =>
    $api<{ data: number[] }>("/api/v1/games/years").catch(
      () => ({ data: [] as number[] }),
    ),
  );

  const years = computed<number[]>(() => data.value?.data ?? []);
  // The request never rejects (failures become an empty list), so once the
  // call above has been awaited the list is final.
  const loaded = computed(() => data.value != null);

  return { years, loaded };
}
