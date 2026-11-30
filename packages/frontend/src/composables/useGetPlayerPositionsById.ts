import { computed } from "vue";
import { useNuxtApp, useAsyncData } from "nuxt/app";
import type {
  GoalkeeperRecord,
  PlayerPositionsResponse,
  PositionGroupCount,
} from "@ministrosfc/shared";

/**
 * Positions a player has played (grouped, with per-position detail) and their
 * goalkeeper record. Career-wide: independent of the year filter on the page.
 * A failed request leaves both empty so the page still renders.
 */
export function useGetPlayerPositionsById(id: string) {
  const { $api } = useNuxtApp();

  const { data, pending, error, refresh } = useAsyncData(
    `player-positions-${id}`,
    () =>
      $api<{ data: PlayerPositionsResponse }>(
        `/api/v1/statistics/players/${id}/positions`,
      ).catch(() => null),
  );

  const groups = computed<PositionGroupCount[]>(
    () => data.value?.data?.groups ?? [],
  );
  const goalkeeper = computed<GoalkeeperRecord | null>(
    () => data.value?.data?.goalkeeper ?? null,
  );

  return { groups, goalkeeper, pending, error, refresh };
}
