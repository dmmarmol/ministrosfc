<script setup lang="ts">
import { GameStatus, type Game } from "@ministrosfc/shared";
import ScheduleFilters from "~/components/pages/schedule/ScheduleFilters.vue";
import ScheduleSections from "~/components/pages/schedule/ScheduleSections.vue";
import { useGameYears } from "~/composables/useGameYears";
import { useUrlFilters } from "~/composables/useUrlFilters";

const { t } = useI18n();
definePageMeta({ public: true, layout: "sheet" });
useHead({ title: t("common.calendario") });

const { $api } = useNuxtApp();

type View = "all" | "upcoming" | "past";
const views: { key: View; label: string }[] = [
  { key: "all", label: t("common.todos") },
  { key: "upcoming", label: t("schedule.proximos") },
  { key: "past", label: t("common.resultados") },
];

// How many games each section requests (spec 030). "ALL" sends no limit.
const LIMIT_OPTIONS = ["25", "50", "100", "ALL"] as const;
const DEFAULT_LIMIT = "50";

const { data: teamsData } = await useAsyncData("schedule-teams", () =>
  $api<{ data: any[] }>("/api/v1/opponent-teams"),
);
const teams = computed(() => teamsData.value?.data ?? []);
const { years, loaded: yearsLoaded } = await useGameYears();

// Filters live in the URL (spec 024). The control id is the param name.
// Opponent ids are validated once the teams have loaded.
const { filters } = useUrlFilters({
  view: {
    kind: "enum",
    allowed: views.map((v) => v.key),
    defaultValue: "all",
  },
  opponentFilter: {
    kind: "id",
    allowed: () =>
      teamsData.value ? teams.value.map((team: { id: string }) => team.id) : undefined,
    allValue: "",
  },
  limit: {
    kind: "enum",
    allowed: LIMIT_OPTIONS,
    defaultValue: DEFAULT_LIMIT,
    allValue: "ALL",
  },
  year: {
    kind: "id",
    allowed: () => (yearsLoaded.value ? years.value.map(String) : undefined),
    allValue: "",
  },
});
const { view, opponentFilter, limit, year } = filters;

const limitNumber = computed(() => (limit.value === "ALL" ? null : Number(limit.value)));

const list = (status: GameStatus) =>
  $api<{ data: Game[] }>("/api/v1/games", {
    query: {
      status,
      ...(opponentFilter.value ? { opponentTeamId: opponentFilter.value } : {}),
      ...(limitNumber.value !== null ? { limit: limitNumber.value } : {}),
      ...(year.value ? { year: Number(year.value) } : {}),
    },
  }).then((r) => r.data ?? []);

// Both halves load once; the buttons only choose what is shown.
const { data, pending, error, refresh } = await useAsyncData(
  "schedule",
  async () => {
    const [scheduled, cancelled, completed] = await Promise.all([
      list(GameStatus.SCHEDULED),
      list(GameStatus.CANCELLED),
      list(GameStatus.COMPLETED),
    ]);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const seen = new Set<string>();
    const upcoming = [
      ...scheduled,
      ...cancelled.filter((g) => new Date(g.date) >= startOfToday),
    ].filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)));
    return { upcoming, past: completed };
  },
);

watch([opponentFilter, limit, year], () => refresh());

const byDate = (dir: 1 | -1) => (a: Game, b: Game) =>
  dir * (new Date(a.date).getTime() - new Date(b.date).getTime());

function monthGroups(games: Game[]) {
  const out: { key: string; label: string; items: Game[] }[] = [];
  for (const g of games) {
    const d = new Date(g.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    let grp = out.find((x) => x.key === key);
    if (!grp) {
      const label = d.toLocaleDateString("es-AR", { month: "long", year: "numeric" });
      grp = { key, label: label.charAt(0).toUpperCase() + label.slice(1), items: [] };
      out.push(grp);
    }
    grp.items.push(g);
  }
  return out;
}

const upcomingGroups = computed(() =>
  monthGroups([...(data.value?.upcoming ?? [])].sort(byDate(1))),
);
const pastGroups = computed(() =>
  monthGroups([...(data.value?.past ?? [])].sort(byDate(-1))),
);

const sections = computed(() => {
  const s = [
    {
      key: "upcoming" as const,
      title: t("schedule.proximosPartidos"),
      groups: upcomingGroups.value,
      count: data.value?.upcoming.length ?? 0,
      empty: t("schedule.noHayPartidosProximos"),
    },
    {
      key: "past" as const,
      title: t("common.partidosJugados"),
      groups: pastGroups.value,
      count: data.value?.past.length ?? 0,
      empty: t("common.todaviaNoHayPartidos"),
    },
  ];
  return view.value === "all" ? s : s.filter((x) => x.key === view.value);
});
const hasData = computed(() => !!data.value);
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 pb-12 pt-6">
    <UiSheetTitle>{{ t("common.calendario") }}</UiSheetTitle>

    <div id="view" class="mt-5 flex flex-wrap gap-2" role="group" :aria-label="t('schedule.ver')">
      <button
        v-for="v in views"
        :key="v.key"
        type="button"
        class="sheet-chip"
        :aria-pressed="view === v.key"
        @click="view = v.key"
      >
        {{ v.label }}
      </button>
    </div>

    <ScheduleFilters
      v-model:opponent="opponentFilter"
      v-model:limit="limit"
      v-model:year="year"
      :teams="teams"
      :years="years"
    />

    <p v-if="error" class="mt-8 text-lg" role="alert">
      {{ t("errors.noSePudoCargarEl2") }}
      <button type="button" class="sheet-link ml-1" @click="refresh()">{{ t("schedule.reintentar") }}</button>
    </p>
    <UiSheetMessage v-else-if="!hasData" class="mt-6">{{ t("schedule.cargandoPartidos") }}</UiSheetMessage>
    <div v-else class="transition-opacity" :class="pending && 'opacity-60'">
      <ScheduleSections
        :sections="sections"
        :limit="limitNumber"
        :filtered="!!opponentFilter || !!year"
      />
    </div>
  </div>
</template>
