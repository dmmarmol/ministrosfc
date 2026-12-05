<script setup lang="ts">
import type { GamesSort } from "@ministrosfc/shared";
import PlayerGamesFilters from "./PlayerGamesFilters.vue";
import PlayerGameRow from "./PlayerGameRow.vue";
import type {
  PlayerGameDraft,
  PlayerGameViewRow,
} from "~/composables/usePlayerGames";

/** White box on the player edit page: filters heading, then the games list. */
defineProps<{
  rows: PlayerGameViewRow[];
  pending?: boolean;
  error?: unknown;
}>();
const emit = defineEmits<{
  (e: "update:draft", gameId: string, patch: PlayerGameDraft): void;
}>();

const limit = defineModel<string>("limit", { default: "50" });
const sort = defineModel<GamesSort>("sort", { default: "desc" as GamesSort });

const { t } = useI18n();
</script>

<template>
  <section
    class="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm"
    data-testid="player-games-panel"
    :aria-label="t('adminPlayerGames.titulo')"
  >
    <h3 class="px-4 pt-4 text-base font-semibold text-gray-800">
      {{ t("adminPlayerGames.titulo") }}
    </h3>
    <PlayerGamesFilters v-model:limit="limit" v-model:sort="sort" class="mt-3" />

    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      :title="t('adminPlayerGames.error')"
      class="m-4"
    />
    <p v-else-if="pending && !rows.length" class="px-4 py-6 text-sm text-gray-500">
      {{ t("adminPlayerGames.cargando") }}
    </p>
    <p v-else-if="!rows.length" class="px-4 py-6 text-sm text-gray-500">
      {{ t("adminPlayerGames.vacio") }}
    </p>
    <ul v-else :class="{ 'opacity-60': pending }">
      <PlayerGameRow
        v-for="row in rows"
        :key="row.gameId"
        :row="row"
        @update:draft="(patch) => emit('update:draft', row.gameId, patch)"
      />
    </ul>
  </section>
</template>
