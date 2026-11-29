import { computed, type WritableComputedRef } from "vue";
import { OPTION_FILTER_ALL, PlayerStatus } from "@ministrosfc/shared";
import { useQueryParams } from "~/composables/useQueryParams";
import { useUrlFilter } from "~/composables/useUrlFilter";

type PlayerStatusFilter = PlayerStatus | typeof OPTION_FILTER_ALL;

export interface StatsFilters {
  playerSearch: string;
  mode: string;
  year: string;
  tournament: string;
  rivalId: string;
  playerId: string;
  playerStatus: PlayerStatusFilter;
  playgroundId: string;
}

export function useStatsFilters() {
  const qp = useQueryParams();

  // Free-form values (ids, names, years) whose options live in the filter
  // components; the "all" option clears the param, as it always did.
  function makeFilter(key: keyof StatsFilters): WritableComputedRef<string> {
    const filter = useUrlFilter<string>(key, {
      kind: "id",
      allowed: () => undefined,
      allValue: "",
    });
    return computed({
      get: () => filter.value,
      set: (v: string) => {
        filter.value = v === OPTION_FILTER_ALL ? "" : v;
      },
    });
  }

  const filters = computed<StatsFilters>(() => ({
    playerSearch: qp.get("playerSearch") ?? "",
    mode: qp.get("mode") ?? "",
    year: qp.get("year") ?? "",
    tournament: qp.get("tournament") ?? "",
    rivalId: qp.get("rivalId") ?? "",
    playerId: qp.get("playerId") ?? "",
    playerStatus:
      (qp.get("playerStatus") as PlayerStatusFilter) || PlayerStatus.ACTIVE,
    playgroundId: qp.get("playgroundId") ?? "",
  }));

  const playerSearch = useUrlFilter<string>("playerSearch", { kind: "text" });
  const year = makeFilter("year");
  const tournament = makeFilter("tournament");
  const rivalId = makeFilter("rivalId");
  const playerId = makeFilter("playerId");
  // Default is ACTIVE, so "all" is not the default and is written as ALL.
  const playerStatus = useUrlFilter<PlayerStatusFilter>("playerStatus", {
    kind: "enum",
    allowed: [PlayerStatus.ACTIVE, PlayerStatus.INACTIVE, OPTION_FILTER_ALL],
    defaultValue: PlayerStatus.ACTIVE,
    allValue: OPTION_FILTER_ALL,
  });
  const playgroundId = makeFilter("playgroundId");

  async function setFilter(key: keyof StatsFilters, value: string) {
    await qp.set(key, value);
  }

  async function resetFilters() {
    await qp.reset();
  }

  return {
    filters,
    setFilter,
    resetFilters,
    playerSearch,
    year,
    tournament,
    rivalId,
    playerId,
    playerStatus,
    playgroundId,
  };
}
