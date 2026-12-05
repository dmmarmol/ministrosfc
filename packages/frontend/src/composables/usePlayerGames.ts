import { computed, ref, watch } from "vue";
import {
  GamesSort,
  OPTION_FILTER_ALL,
  PLAYER_GAME_STAT_MAX,
  type PlayerGameRow,
  type PlayerGameUpdate,
  type PlayerGamesResponse,
} from "@ministrosfc/shared";
import { defineUrlFilter } from "~/composables/useUrlFilter";
import { useUrlFilters } from "~/composables/useUrlFilters";

export const GAME_STAT_FIELDS = [
  "goalsScored",
  "assists",
  "yellowCards",
  "redCards",
] as const;
export type GameStatField = (typeof GAME_STAT_FIELDS)[number];

/** A pending edit of one row. A stat is `null` while its input is empty. */
export type PlayerGameDraft = Partial<
  Omit<PlayerGameUpdate, "gameId" | GameStatField>
> & { [K in GameStatField]?: number | null };

/** A row as displayed: the fetched row with its draft laid over it. */
export type PlayerGameViewRow = Omit<PlayerGameRow, GameStatField> & {
  [K in GameStatField]: number | null;
};

const LIMIT_OPTIONS = ["25", "50", "100", OPTION_FILTER_ALL] as const;
const DRAFT_FIELDS = ["position", ...GAME_STAT_FIELDS] as const;

export function isValidStat(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= PLAYER_GAME_STAT_MAX
  );
}

/**
 * The games a player has played (spec 039): the paged list read from the CMS
 * and the pending edits. Limit and order live in the URL; edits live here
 * until the page saves them, and survive any refetch, so a row that leaves the
 * list after changing "Cantidad" still goes in the save.
 */
export async function usePlayerGames(playerId: string) {
  const { $api } = useNuxtApp();

  const { filters } = useUrlFilters({
    limit: defineUrlFilter<string>({
      kind: "enum",
      allowed: LIMIT_OPTIONS,
      defaultValue: "50",
    }),
    sort: defineUrlFilter<GamesSort>({
      kind: "enum",
      allowed: Object.values(GamesSort),
      defaultValue: GamesSort.NEWEST,
    }),
  });
  const { limit, sort } = filters;

  const { data, pending, error, refresh } = await useAsyncData(
    `player-games-${playerId}`,
    () =>
      $api<PlayerGamesResponse>(`/api/v1/players/${playerId}/games`, {
        query: { limit: limit.value, sort: sort.value },
      }),
    // Private endpoint (a player's stats are never public) and the sign-in token
    // only exists in the browser, so it cannot be requested during the server render.
    { server: false },
  );
  watch([limit, sort], () => refresh());

  const rows = computed<PlayerGameRow[]>(() => data.value?.data ?? []);
  const total = computed(() => data.value?.meta.total ?? 0);

  // Latest fetched value of every row ever shown, to compare drafts against.
  const baseline = ref<Record<string, PlayerGameRow>>({});
  watch(
    rows,
    (list) => {
      const next = { ...baseline.value };
      for (const row of list) next[row.gameId] = row;
      baseline.value = next;
    },
    { immediate: true },
  );

  const drafts = ref<Record<string, PlayerGameDraft>>({});

  function sameAsFetched(gameId: string, field: (typeof DRAFT_FIELDS)[number], value: unknown) {
    const base = baseline.value[gameId];
    return !!base && base[field] === value;
  }

  function setDraft(gameId: string, patch: PlayerGameDraft) {
    const merged: Record<string, unknown> = { ...drafts.value[gameId], ...patch };
    for (const field of DRAFT_FIELDS) {
      if (field in merged && sameAsFetched(gameId, field, merged[field])) {
        delete merged[field];
      }
    }
    const next = { ...drafts.value };
    if (Object.keys(merged).length) next[gameId] = merged as PlayerGameDraft;
    else delete next[gameId];
    drafts.value = next;
  }

  function discard() {
    drafts.value = {};
  }

  const rowsWithDrafts = computed<PlayerGameViewRow[]>(() =>
    rows.value.map((row) => ({ ...row, ...drafts.value[row.gameId] })),
  );

  const dirty = computed(() => Object.keys(drafts.value).length > 0);

  const hasInvalid = computed(() =>
    Object.values(drafts.value).some((draft) =>
      GAME_STAT_FIELDS.some(
        (field) => field in draft && !isValidStat(draft[field]),
      ),
    ),
  );

  /** The changed rows (only changed fields) for PATCH /players/:id, or undefined. */
  function payload(): PlayerGameUpdate[] | undefined {
    const changes = Object.entries(drafts.value).map(([gameId, draft]) => ({
      gameId,
      ...draft,
    }));
    return changes.length ? (changes as PlayerGameUpdate[]) : undefined;
  }

  return {
    limit,
    sort,
    rows,
    total,
    pending,
    error,
    refresh,
    rowsWithDrafts,
    drafts,
    setDraft,
    discard,
    dirty,
    hasInvalid,
    payload,
  };
}
