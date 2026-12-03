<script setup lang="ts">
import {
  OPTION_FILTER_ALL,
  PlayerStatus,
  PlayerType,
  Position,
  PositionGroup,
  type PlayerPublic,
} from "@ministrosfc/shared";
import {
  filterRegisteredPlayers,
  resolveRosterStatus,
  rosterLineOf,
  type RosterStatusFilter,
} from "~/utils/roster";
import RosterFilters from "~/components/pages/roster/RosterFilters.vue";
import RosterGroups from "~/components/pages/roster/RosterGroups.vue";
import { useAuthStore } from "~/stores/auth";
import { useUrlFilters } from "~/composables/useUrlFilters";


const { t } = useI18n();
definePageMeta({ public: true, layout: "sheet", sheetWide: true });
useHead({ title: t("common.plantilla") });

const { $api } = useNuxtApp();
const authStore = useAuthStore();

// Filters live in the URL (spec 024). The control id is the param name.
// Signed-out visitors default to active players; signed-in users to "Todos".
const { filters } = useUrlFilters({
  search: { kind: "text" },
  positionFilter: {
    kind: "enum",
    allowed: Object.values(Position),
    allValue: "",
  },
  statusFilter: {
    kind: "enum",
    allowed: [PlayerStatus.ACTIVE, PlayerStatus.INACTIVE, OPTION_FILTER_ALL],
    allValue: OPTION_FILTER_ALL,
    defaultValue: () =>
      authStore.isAuthenticated ? OPTION_FILTER_ALL : PlayerStatus.ACTIVE,
  },
});
const { search, positionFilter, statusFilter } = filters;

// Searching looks across every status; the derived value is never written to the URL.
const effectiveStatus = computed(() =>
  resolveRosterStatus(search.value, statusFilter.value as RosterStatusFilter),
);

// The key carries the status so a payload cached for one filter (the signed-out default render is
// ACTIVE) is never reused to hydrate another filter opened directly through the URL.
const { data, pending } = await useAsyncData(
  () => `roster-${effectiveStatus.value}`,
  () =>
    $api<{ data: PlayerPublic[] }>("/api/v1/players", {
      query: {
        status: effectiveStatus.value,
        playerType: PlayerType.REGISTERED,
        limit: 100,
      },
    }),
  { watch: [effectiveStatus] },
);

function statusLabel(status: unknown): string {
  if (status === PlayerStatus.ACTIVE) return t("common.activo");
  if (status === PlayerStatus.INACTIVE) return t("common.inactivo");
  return t("common.sinEstado");
}

// Career totals per player (public endpoint); the roster still works without them.
const { data: statsData } = await useAsyncData("roster-stats", () =>
  $api<{ data: any[] }>("/api/v1/statistics/players")
    .then((r) => r.data ?? [])
    .catch(() => [] as any[]),
);
const statsById = computed(() => {
  const m = new Map<string, { gamesPlayed: number; goals: number; assists: number }>();
  for (const s of statsData.value ?? [])
    m.set(s.playerId, {
      gamesPlayed: s.gamesPlayed,
      goals: s.goals,
      assists: s.assists,
    });
  return m;
});

const filteredPlayers = computed(() =>
  filterRegisteredPlayers(
    data.value?.data ?? [],
    search.value,
    positionFilter.value,
    effectiveStatus.value,
  ),
);

// Sections follow the shared position groups (wing-backs are midfielders).
const lines = [
  { title: t("roster.arco"), group: PositionGroup.GOALKEEPER },
  { title: t("roster.defensa"), group: PositionGroup.DEFENDER },
  { title: t("roster.mediocampo"), group: PositionGroup.MIDFIELDER },
  { title: t("roster.ataque"), group: PositionGroup.FORWARD },
];

const groups = computed(() => {
  const byDorsal = (a: any, b: any) =>
    (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999) ||
    a.lastName.localeCompare(b.lastName, "es");
  const used = new Set<string>();
  const out = lines
    .map((l) => {
      const items = filteredPlayers.value
        .filter((p: any) => rosterLineOf(p) === l.group)
        .sort(byDorsal);
      items.forEach((p: any) => used.add(p.id));
      return { title: l.title, items };
    })
    .filter((g) => g.items.length);
  const rest = filteredPlayers.value
    .filter((p: any) => !used.has(p.id))
    .sort(byDorsal);
  if (rest.length) out.push({ title: t("common.sinPosicion"), items: rest });
  return out;
});
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 pb-12 pt-6">
    <UiSheetTitle>{{ t("common.plantilla") }}</UiSheetTitle>

    <UiPlayerActiveRuleNotice class="mt-5" />
    <RosterFilters
      v-model:search="search"
      v-model:position-filter="positionFilter"
      v-model:status-filter="statusFilter"
    />

    <UiSheetMessage v-if="pending" class="mt-8">{{ t("roster.cargandoPlantilla") }}</UiSheetMessage>
    <template v-else-if="groups.length">
      <RosterGroups
        :groups="groups"
        :stats-by-id="statsById"
        :show-status="effectiveStatus === OPTION_FILTER_ALL"
        :status-label="statusLabel"
      />
    </template>
    <UiSheetMessage v-else tone="empty" class="mt-8">{{ t("errors.noSeEncontraronJugadores") }}</UiSheetMessage>
  </div>
</template>
