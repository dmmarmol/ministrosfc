<script setup lang="ts">
import { h } from "vue";
import {
  GameStatus,
  PLAYER_GAME_STAT_MAX,
  formatDate,
  type Position,
} from "@ministrosfc/shared";
import type { ColumnDef } from "~/types/table.js";
import UiPositionSelect from "~/components/ui/Position/Select.vue";
import GameStatusBadge from "~/components/pages/games/GameStatusBadge.vue";
import StatField from "~/components/ui/StatField.vue";
import { cellLink, cellName } from "~/components/ui/Table/table-utils.js";
import {
  GAME_STAT_FIELDS,
  isValidStat,
  type GameStatField,
  type PlayerGameDraft,
  type PlayerGameViewRow,
} from "~/composables/usePlayerGames";
import { PARTICIPANT_STATS } from "~/utils/participantStats";

/**
 * The player's games as a table, with the same look and the same editable cells
 * as the participants table of the game form. Edits are not stored here: each
 * change is emitted as a draft patch for its game.
 */
defineProps<{ rows: PlayerGameViewRow[] }>();
const emit = defineEmits<{
  (e: "update:draft", gameId: string, patch: PlayerGameDraft): void;
}>();

const { t } = useI18n();

function rowInvalid(row: PlayerGameViewRow) {
  return GAME_STAT_FIELDS.some((field) => !isValidStat(row[field]));
}

/** An empty input becomes null (invalid); anything else is its number, valid or not. */
function onStat(gameId: string, field: GameStatField, raw: string) {
  const value = raw.trim() === "" ? null : Number(raw);
  emit("update:draft", gameId, { [field]: value });
}

const columns: ColumnDef<PlayerGameViewRow>[] = [
  { accessorKey: "gameId" },
  {
    accessorKey: "opponentName",
    header: t("adminPlayerGames.juego"),
    meta: { class: { th: "text-xs" } },
    cell: ({ row }) => {
      const game = row.original;
      const date = formatDate(game.date, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      return h("div", { "data-testid": `player-game-${game.gameId}` }, [
        cellLink(
          t("adminPlayerGames.contraRival", { name: game.opponentName }),
          `/admin/games/${game.gameId}`,
        ),
        h("br"),
        cellName(date, { class: "text-xs text-gray-500" }),
        game.status !== GameStatus.COMPLETED
          ? h(GameStatusBadge, { status: game.status, class: "ml-2" })
          : null,
        rowInvalid(game)
          ? h(
              "p",
              { class: "text-xs text-red-600", role: "alert" },
              t("adminPlayerGames.statEntera", { max: PLAYER_GAME_STAT_MAX }),
            )
          : null,
      ]);
    },
  },
  {
    accessorKey: "position",
    header: t("adminPlayerGames.posicion"),
    meta: { class: { th: "text-xs", td: "text-center" } },
    cell: ({ row }) =>
      h(UiPositionSelect, {
        modelValue: row.original.position ?? undefined,
        includeAll: false,
        placeholder: t("adminPlayerGames.sinPosicion"),
        "aria-label": t("adminPlayerGames.posicion"),
        size: "sm",
        borderless: true,
        class: "w-full",
        "data-testid": `position-${row.original.gameId}`,
        "onUpdate:modelValue": (value: Position | string | undefined) =>
          emit("update:draft", row.original.gameId, {
            position: (value as Position | undefined) ?? null,
          }),
      }),
  },
  ...PARTICIPANT_STATS.map(
    (stat): ColumnDef<PlayerGameViewRow> => ({
      accessorKey: stat.field,
      header: () =>
        h(
          "span",
          { title: t(stat.labelKey) },
          stat.shortKey ? `${stat.icon} ${t(stat.shortKey)}` : stat.icon,
        ),
      meta: { class: { th: "text-xs text-center", td: "text-center" } },
      cell: ({ row }) =>
        h(StatField, {
          type: "number",
          min: 0,
          max: PLAYER_GAME_STAT_MAX,
          step: 1,
          modelValue: row.original[stat.field],
          emptyText: stat.emptyText,
          invalid: !isValidStat(row.original[stat.field]),
          ariaLabel: t(stat.labelKey),
          "data-testid": `stat-${row.original.gameId}-${stat.field}`,
          onCommit: (value: string) =>
            onStat(row.original.gameId, stat.field, value),
        }),
    }),
  ),
];

const columnVisibility = ref<Record<string, boolean>>({ gameId: false });
</script>

<template>
  <UTable
    :columns="columns"
    :data="rows"
    :column-visibility="columnVisibility"
  />
</template>
