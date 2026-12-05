<script setup lang="ts">
import { h } from "vue";
import { PlayerType, type Position } from "@ministrosfc/shared";
import type { ColumnDef, ColumnSort } from "~/types/table.js";
import {
  cellButton,
  cellJerseyNumber,
  cellLink,
  cellName,
  sortByPositionEnumOrder,
  sortableHeader,
} from "~/components/ui/Table/table-utils.js";
import {
  useInjectedGameLineup,
  type LineupStatKey,
} from "~/composables/useGameLineup";
import StatField from "~/components/ui/StatField.vue";
import ParticipantPositionCell from "./ParticipantPositionCell.vue";

/**
 * Participants table of the game form. It renders the staged lineup: removing
 * a row and editing position or stats change the lineup only; everything is
 * saved with the game (spec 029).
 */
type GameParticipantRow = {
  id: string;
  goalsScored: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  playerId: string;
  jerseyNumber: number | null;
  position: string;
  defaultPosition: Position | null;
  playerName: string;
  playerNickname: string;
  playerType: PlayerType;
  invitedByName: string;
};

const lineup = useInjectedGameLineup();

function statCell(key: LineupStatKey, row: GameParticipantRow, empty = "0") {
  return h(StatField, {
    modelValue: row[key],
    emptyText: empty,
    onCommit: (nextValue: string) => {
      const numericValue = Number(nextValue);
      if (nextValue.trim() === "" || Number.isNaN(numericValue)) return;
      lineup.setStat(row.playerId, key, numericValue);
    },
  });
}

const columns: ColumnDef<GameParticipantRow>[] = [
  {
    accessorKey: "id",
  },
  {
    id: "actions",
    meta: {
      class: {
        // th: "text-right",
        th: "text-xs",
        // td: "text-right",
      },
    },
    cell: ({ row }) => {
      return cellButton("", {
        size: "sm",
        variant: "ghost",
        color: "neutral",
        icon: "mdi:trash-can-outline",
        title: "Eliminar jugador",
        onClick: () => lineup.remove(row.original.playerId),
      });
    },
  },
  {
    accessorKey: "playerName",
    header: sortableHeader("Jugador"),
    title: "Nombre del jugador",
    enableSorting: true,
    meta: {
      class: {
        th: "text-xs",
      },
    },
    cell: ({ row }) => {
      const playerName: string = row.getValue("playerName") ?? "";
      const invitedByName: string = row.original.invitedByName ?? "";
      const invitedByLabel: string = invitedByName
        ? `Invitado por: ${invitedByName}`
        : "";
      const playerId: string = row.original.playerId;

      return h("div", {}, [
        cellLink(playerName, `/admin/players/${playerId}/edit`),
        h("br"),
        cellName(invitedByLabel, {
          class: "text-xs text-gray-500 text-[10px]",
        }),
      ]);
    },
  },
  {
    accessorKey: "playerNickname",
    header: "Apodo",
    title: "Apodo del jugador",
    enableSorting: true,
    meta: {
      class: {
        th: "text-xs",
      },
    },
    cell: ({ row }) => {
      const playerNickname: string = row.getValue("playerNickname") ?? "";
      return cellName(playerNickname, {
        class: "text-xs text-gray-500 italic",
      });
    },
  },
  {
    accessorKey: "position",
    header: sortableHeader("Posición"),
    title: "Posición",
    enableSorting: true,
    meta: {
      class: {
        th: "text-xs",

        td: "text-center",
      },
    },
    sortingFn: sortByPositionEnumOrder,
    cell: ({ row }) => {
      const position = (row.getValue("position") || null) as Position | null;
      // The position played in THIS game, staged in the lineup until the game is saved.
      return h(ParticipantPositionCell, {
        playerId: row.original.playerId,
        position,
        defaultPosition: row.original.defaultPosition,
      });
    },
  },
  {
    accessorKey: "goalsScored",
    header: sortableHeader("⚽ Gol"),
    title: "Goles anotados por el jugador",
    enableSorting: true,
    meta: {
      class: {
        th: "text-xs",
        td: "text-center",
      },
    },
    cell: ({ row }) => statCell("goalsScored", row.original),
  },
  {
    accessorKey: "assists",
    header: sortableHeader("🎯 Asist."),
    title: "Asistencias del jugador",
    enableSorting: true,
    meta: {
      class: {
        th: "text-xs",
        td: "text-center",
      },
    },
    cell: ({ row }) => statCell("assists", row.original, "-"),
  },
  {
    accessorKey: "yellowCards",
    header: sortableHeader("🟨"),
    title: "Tarjetas amarillas recibidas por el jugador",
    enableSorting: true,
    meta: {
      class: {
        th: "text-xs",
        td: "text-center",
      },
    },
    cell: ({ row }) => statCell("yellowCards", row.original),
  },
  {
    accessorKey: "redCards",
    header: sortableHeader("🟥"),
    title: "Tarjetas rojas recibidas por el jugador",
    enableSorting: true,
    meta: {
      class: {
        th: "text-xs",
        td: "text-center",
      },
    },
    cell: ({ row }) => statCell("redCards", row.original),
  },
  {
    accessorKey: "jerseyNumber",
    header: "Dorsal",
    title: "Dorsal",
    enableSorting: true,
    meta: {
      class: {
        td: "text-center flex items-center justify-center",
      },
    },
    cell: ({ row }) => {
      const jerseyNumber: number = row.getValue("jerseyNumber") ?? null;
      const playerType: PlayerType = row.original.playerType;

      return cellJerseyNumber({
        jerseyNumber: jerseyNumber,
        isGuest: playerType === PlayerType.GUEST,
      });
    },
  },
];

const columnVisibility = ref<
  Partial<Record<keyof GameParticipantRow, boolean>>
>({
  id: false,
});

const columnSorting = ref<ColumnSort<keyof GameParticipantRow>[]>([
  { id: "position", desc: false },
]);

const tableRows = computed((): GameParticipantRow[] =>
  lineup.rows.value.map((row) => ({
    id: row.savedParticipantId ?? row.playerId,
    playerId: row.playerId,
    goalsScored: row.goalsScored,
    assists: row.assists,
    yellowCards: row.yellowCards,
    redCards: row.redCards,
    jerseyNumber: row.player.jerseyNumber,
    position: row.position ?? "",
    defaultPosition: row.player.position ?? null,
    playerName: `${row.player.firstName} ${row.player.lastName}`.trim(),
    playerNickname: row.player.nickname ?? "",
    playerType: row.player.playerType ?? PlayerType.GUEST,
    invitedByName: row.player.invitedByName ?? "",
  })),
);
</script>
<template>
  <UTable
    :columns="columns"
    :data="tableRows"
    :column-visibility="columnVisibility"
    v-model:sorting="columnSorting"
  />
</template>
