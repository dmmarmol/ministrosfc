/**
 * Fetches the list of players for use in player pickers and statistics filters.
 * Backed by GET /api/v1/players (public).
 *
 * `status`:
 *  - `null`/undefined → active players only (default)
 *  - `PlayerStatus.ACTIVE` / `PlayerStatus.INACTIVE` → that status only
 *  - `OPTION_FILTER_ALL` → every player, requested in pages of 500 until the
 *    API reports no more pages, so the list is never truncated
 *
 * Returns `availablePlayers` as `{ value, label, status }[]` sorted
 * alphabetically by display name, plus the request's `pending` and `error`.
 */
import type { SelectItem } from "#ui/types";
import {
  OPTION_FILTER_ALL,
  PlayerStatus,
  type Player,
  type PlayerListResponse,
} from "@ministrosfc/shared";
import { toRef, type MaybeRef } from "vue";

const PAGE_SIZE = 500;

export type AvailablePlayerStatus =
  | PlayerStatus
  | typeof OPTION_FILTER_ALL
  | null;

export type AvailablePlayerItem = SelectItem & {
  value: string;
  label: string;
  status: PlayerStatus | null;
};

type PlayerRow = Pick<
  Player,
  "id" | "firstName" | "lastName" | "nickname" | "status"
>;

export function useStatisticsAvailablePlayers(
  status?: MaybeRef<AvailablePlayerStatus | undefined>,
  enabled: MaybeRef<boolean> = true,
) {
  const { $api } = useNuxtApp() as unknown as {
    $api: <T>(url: string, opts?: { query?: Record<string, unknown> }) => Promise<T>;
  };

  const statusRef = toRef(status);
  const isEnabled = toRef(enabled);

  const queryStatus = computed<PlayerStatus | typeof OPTION_FILTER_ALL>(() => {
    const value = statusRef.value;
    if (
      value === PlayerStatus.ACTIVE ||
      value === PlayerStatus.INACTIVE ||
      value === OPTION_FILTER_ALL
    ) {
      return value;
    }
    return PlayerStatus.ACTIVE;
  });

  const { data, pending, error } = useAsyncData(
    () => `statistics-available-players-${queryStatus.value}`,
    async () => {
      if (!isEnabled.value) return null;

      const fetchPage = (page: number) =>
        $api<PlayerListResponse>("/api/v1/players", {
          query: { limit: PAGE_SIZE, page, status: queryStatus.value },
        });

      const first = await fetchPage(1);
      const byId = new Map<string, PlayerRow>();
      const collect = (rows: PlayerRow[]) => {
        for (const row of rows) byId.set(row.id, row);
      };
      collect(first.data);

      const totalPages = first.meta?.totalPages ?? 1;
      for (let page = 2; page <= totalPages; page++) {
        collect((await fetchPage(page)).data);
      }

      return { data: [...byId.values()] };
    },
    { server: false, watch: [queryStatus, isEnabled] },
  );

  const availablePlayers = computed((): AvailablePlayerItem[] => {
    return (data.value?.data ?? [])
      .map((p) => ({
        value: p.id,
        label: `${p.firstName} ${p.lastName}`.trim(),
        status: p.status ?? null,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  return { availablePlayers, pending, error };
}
