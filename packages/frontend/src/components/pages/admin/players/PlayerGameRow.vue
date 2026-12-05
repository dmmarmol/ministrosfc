<script setup lang="ts">
import {
  GameStatus,
  PLAYER_GAME_STAT_MAX,
  formatDate,
  type Position,
} from "@ministrosfc/shared";
import UiPositionSelect from "~/components/ui/Position/Select.vue";
import GameStatusBadge from "~/components/pages/games/GameStatusBadge.vue";
import StatField from "~/components/ui/StatField.vue";
import {
  GAME_STAT_FIELDS,
  isValidStat,
  type GameStatField,
  type PlayerGameDraft,
  type PlayerGameViewRow,
} from "~/composables/usePlayerGames";

/**
 * One game of the player: link to the game, the position played and the four
 * stats. Edits are not stored here: each change is emitted as a draft patch.
 */
const props = defineProps<{ row: PlayerGameViewRow }>();
const emit = defineEmits<{ (e: "update:draft", patch: PlayerGameDraft): void }>();

const { t } = useI18n();

// Same icons as the game form participants table; the words stay for tooltips and readers.
const STATS: { field: GameStatField; icon: string; labelKey: string }[] = [
  { field: "goalsScored", icon: "⚽", labelKey: "adminPlayerGames.goles" },
  { field: "assists", icon: "🎯", labelKey: "adminPlayerGames.asistencias" },
  { field: "yellowCards", icon: "🟨", labelKey: "adminPlayerGames.amarillas" },
  { field: "redCards", icon: "🟥", labelKey: "adminPlayerGames.rojas" },
];

const date = computed(() =>
  formatDate(props.row.date, { day: "2-digit", month: "2-digit", year: "numeric" }),
);
const invalid = computed(() =>
  GAME_STAT_FIELDS.some((field) => !isValidStat(props.row[field])),
);

function onPosition(value: Position | string | undefined) {
  emit("update:draft", { position: (value as Position | undefined) ?? null });
}

/** An empty input becomes null (invalid); anything else is its number, valid or not. */
function onStat(field: GameStatField, raw: string | number | null | undefined) {
  const value = raw === "" || raw == null ? null : Number(raw);
  emit("update:draft", { [field]: value });
}
</script>

<template>
  <li
    class="space-y-2 border-b border-gray-100 px-4 py-3"
    :data-testid="`player-game-${row.gameId}`"
  >
    <div class="flex flex-wrap items-center gap-2">
      <NuxtLink
        :to="`/admin/games/${row.gameId}`"
        class="font-medium text-brand hover:underline"
      >
        {{ t("adminPlayerGames.contraRival", { name: row.opponentName }) }}
      </NuxtLink>
      <span class="text-xs text-gray-500">{{ date }}</span>
      <GameStatusBadge
        v-if="row.status !== GameStatus.COMPLETED"
        :status="row.status"
      />
    </div>

    <!-- Every editable field of the game in one line, aligned on the text baseline -->
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-2">
      <UiPositionSelect
        :model-value="row.position ?? undefined"
        :include-all="false"
        :placeholder="t('adminPlayerGames.sinPosicion')"
        :aria-label="t('adminPlayerGames.posicion')"
        size="sm"
        class="w-56"
        @update:model-value="onPosition"
      />
      <label
        v-for="stat in STATS"
        :key="stat.field"
        class="inline-flex items-baseline gap-1"
        :title="t(stat.labelKey)"
      >
        <span aria-hidden="true">{{ stat.icon }}</span>
        <span class="sr-only">{{ t(stat.labelKey) }}</span>
        <StatField
          type="number"
          :min="0"
          :max="PLAYER_GAME_STAT_MAX"
          :step="1"
          :model-value="row[stat.field]"
          :invalid="!isValidStat(row[stat.field])"
          :aria-label="t(stat.labelKey)"
          commit-on-blur
          :data-testid="`stat-${stat.field}`"
          @commit="onStat(stat.field, $event)"
        />
      </label>
    </div>

    <p v-if="invalid" class="text-xs text-red-600" role="alert">
      {{ t("adminPlayerGames.statEntera", { max: PLAYER_GAME_STAT_MAX }) }}
    </p>
  </li>
</template>
