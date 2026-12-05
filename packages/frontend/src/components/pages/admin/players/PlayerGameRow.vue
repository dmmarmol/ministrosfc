<script setup lang="ts">
import {
  GameStatus,
  PLAYER_GAME_STAT_MAX,
  formatDate,
  type Position,
} from "@ministrosfc/shared";
import UiPositionSelect from "~/components/ui/Position/Select.vue";
import GameStatusBadge from "~/components/pages/games/GameStatusBadge.vue";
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

const STAT_LABEL_KEYS: Record<GameStatField, string> = {
  goalsScored: "adminPlayerGames.goles",
  assists: "adminPlayerGames.asistencias",
  yellowCards: "adminPlayerGames.amarillas",
  redCards: "adminPlayerGames.rojas",
};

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
    class="grid gap-3 border-b border-gray-100 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_auto]"
    :data-testid="`player-game-${row.gameId}`"
  >
    <div class="min-w-0 space-y-2">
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
      <UiPositionSelect
        :model-value="row.position ?? undefined"
        :include-all="false"
        :placeholder="t('adminPlayerGames.sinPosicion')"
        :aria-label="t('adminPlayerGames.posicion')"
        class="w-full"
        @update:model-value="onPosition"
      />
    </div>

    <div class="grid grid-cols-4 gap-2">
      <label v-for="field in GAME_STAT_FIELDS" :key="field" class="block">
        <span class="block text-xs text-gray-600">{{ t(STAT_LABEL_KEYS[field]) }}</span>
        <UInput
          type="number"
          inputmode="numeric"
          :min="0"
          :max="PLAYER_GAME_STAT_MAX"
          :step="1"
          :model-value="row[field] ?? ''"
          :color="isValidStat(row[field]) ? undefined : 'error'"
          :data-testid="`stat-${field}`"
          class="w-full"
          @update:model-value="onStat(field, $event)"
        />
      </label>
    </div>

    <p
      v-if="invalid"
      class="text-xs text-red-600 lg:col-span-2"
      role="alert"
    >
      {{ t("adminPlayerGames.statEntera", { max: PLAYER_GAME_STAT_MAX }) }}
    </p>
  </li>
</template>
