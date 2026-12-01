<script setup lang="ts">
import { useGetPlayerById } from "~/composables/useGetPlayerById";
import { useGetPlayerStatsById } from "~/composables/useGetPlayerStatsById";
import { useGetPlayerPositionsById } from "~/composables/useGetPlayerPositionsById";
import PlayerFicha from "~/components/player/PlayerFicha.vue";
import PlayerCareerStats from "~/components/pages/player/PlayerCareerStats.vue";
import PlayerStatsByRival from "~/components/pages/player/PlayerStatsByRival.vue";
import PlayerPositions from "~/components/pages/player/PlayerPositions.vue";
import PlayerGoalkeeperStats from "~/components/pages/player/PlayerGoalkeeperStats.vue";
import { useAuthStore } from "~/stores/auth";
import { useUrlFilter } from "~/composables/useUrlFilter";
import { OPTION_FILTER_ALL } from "@ministrosfc/shared";


const { t } = useI18n();
definePageMeta({ public: true, layout: "sheet", sheetWide: true });

const route = useRoute();
const id = route.params.id as string;

// The year filter lives in the URL (spec 024); "all" clears the param.
const yearFilter = useUrlFilter<string>("year", {
  kind: "id",
  allowed: () => undefined,
  allValue: "",
});
const year = computed(() => yearFilter.value || undefined);

const { player, pending } = await useGetPlayerById(id);
const { stats, availableYears } = await useGetPlayerStatsById(id, { year });
const { groups: positionGroups, goalkeeper } = await useGetPlayerPositionsById(id);
const authStore = useAuthStore();

if (!authStore.isAuthenticated && player.value?.status === "INACTIVE") {
  await navigateTo("/roster");
}

function onYearChange(newYear: string) {
  yearFilter.value = newYear === OPTION_FILTER_ALL ? "" : newYear;
}

useHead(() => ({
  title: player.value
    ? `${player.value.firstName} ${player.value.lastName}`
    : t("playersDetail.jugadorNoEncontrado2"),
}));
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 pb-12 pt-6">
    <UiBackButton to="/roster" :label="t('common.plantilla')" />

    <UiSheetMessage v-if="pending" class="mt-6">{{ t("playersDetail.cargandoJugador") }}</UiSheetMessage>
    <div
      v-else-if="player"
      class="mt-4 grid gap-8 md:grid-cols-[minmax(0,22rem)_1fr]"
    >
      <!-- Sticky on wide screens: the ficha keeps its own height and follows the
           scroll once the page moves past it, however long the stats column grows -->
      <div class="md:sticky md:top-4 md:self-start">
        <PlayerFicha
          :player="player"
          size="large"
          :as-link="false"
          :show-stats="false"
        />
      </div>

      <div>
        <UiSheetTitle size="sm">
          {{ player.firstName }} {{ player.lastName }}
        </UiSheetTitle>
        <p v-if="player.status === 'INACTIVE'" class="sheet-label mt-2">
          {{ t("common.inactivo") }}
        </p>

        <div class="mt-8">
          <PlayerCareerStats
            :stats="stats"
            :available-years="availableYears"
            :year="year"
            @year-change="onYearChange"
          />
        </div>

        <PlayerPositions :groups="positionGroups" class="mt-10" />
        <PlayerGoalkeeperStats :goalkeeper="goalkeeper" class="mt-10" />

        <div v-if="authStore.isAuthenticated" class="mt-10">
          <PlayerStatsByRival :player-id="id">
            <template #header>
              <h2 class="sheet-display text-3xl">
                {{ t("playersDetail.estadisticasPorEquipoRival") }}
              </h2>
            </template>
          </PlayerStatsByRival>
        </div>
      </div>
    </div>
    <p v-else class="mt-8 text-lg">{{ t("playersDetail.jugadorNoEncontrado") }}</p>
  </div>
</template>
