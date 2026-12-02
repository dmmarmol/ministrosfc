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
import { useStatisticsAccess } from "~/composables/useStatisticsAccess";
import { useUrlFilter } from "~/composables/useUrlFilter";
import { OPTION_FILTER_ALL, PositionDisplayName } from "@ministrosfc/shared";
import { buildPlayerShareMeta, resolveSsrFailureStatus } from "~/utils/playerShare";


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

const { player, pending, error: playerError, refresh: refreshPlayer } = await useGetPlayerById(id);
const { stats, availableYears, error: statsError, refresh: refreshStats } = await useGetPlayerStatsById(id, { year });
const { groups: positionGroups, goalkeeper } = await useGetPlayerPositionsById(id);
const authStore = useAuthStore();
const { canViewFullStatistics } = useStatisticsAccess();

// Inactive players are only for signed-in visitors. The server cannot know who is signed in
// (the session lives in browser storage), so this runs on the client once auth is restored;
// redirecting during SSR would bounce signed-in users who open the URL directly.
function redirectAnonymousFromInactive() {
  if (!authStore.isAuthenticated && player.value?.status === "INACTIVE") {
    navigateTo("/roster");
  }
}

// Never let a failed server-side load become a cached "not found" page: answer with a status
// (404/503) that Nitro does not cache, and let the browser retry once it has hydrated.
if (import.meta.server) {
  const status = resolveSsrFailureStatus({
    player: player.value,
    errors: [playerError.value, statsError.value],
  });
  if (status) setResponseStatus(useRequestEvent()!, status);
}

onMounted(() => {
  redirectAnonymousFromInactive();
  if (playerError.value && playerError.value.statusCode !== 404) refreshPlayer();
  if (statsError.value) refreshStats();
});

function onYearChange(newYear: string) {
  yearFilter.value = newYear === OPTION_FILTER_ALL ? "" : newYear;
}

// Absolute share URLs need the public origin; fall back to the request's own when unconfigured.
const appUrl =
  (useRuntimeConfig().public.appUrl as string | undefined) || useRequestURL().origin;

const shareMeta = computed(() => {
  const p = player.value;
  if (!p) return null;
  const parts: string[] = [];
  if (p.position) {
    parts.push(
      t("playersDetail.compartirDescripcion", {
        position: PositionDisplayName[p.position] ?? p.position,
        number: p.jerseyNumber ?? "-",
      }),
    );
  }
  if (stats.value) {
    parts.push(
      t("playersDetail.compartirEstadisticas", {
        appearances: stats.value.appearances,
        goals: stats.value.goalsScored,
        assists: stats.value.assists,
      }),
    );
  }
  return buildPlayerShareMeta({
    origin: appUrl,
    path: route.path,
    title: `${p.firstName} ${p.lastName}`,
    description: parts.join(" — ") || t("layoutsSheet.ministrosFc"),
    photoUrl: p.photoUrl,
    fallbackImage: "/images/ministrosfc_logo.jpeg",
  });
});

useHead(() => ({
  title: player.value
    ? `${player.value.firstName} ${player.value.lastName}`
    : t("playersDetail.jugadorNoEncontrado2"),
  link: shareMeta.value ? [{ rel: "canonical", href: shareMeta.value.url }] : [],
}));

useSeoMeta({
  ogType: "profile",
  ogSiteName: t("layoutsSheet.ministrosFc"),
  ogTitle: () => shareMeta.value?.title,
  ogDescription: () => shareMeta.value?.description,
  ogImage: () => shareMeta.value?.image,
  ogUrl: () => shareMeta.value?.url,
  description: () => shareMeta.value?.description,
  twitterCard: "summary",
  twitterTitle: () => shareMeta.value?.title,
  twitterDescription: () => shareMeta.value?.description,
  twitterImage: () => shareMeta.value?.image,
});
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

        <div v-if="canViewFullStatistics" class="mt-10">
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
