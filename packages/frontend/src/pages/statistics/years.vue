<script setup lang="ts">
import StatsField from "~/components/pages/statistics/StatsField.vue";
import StatsFilterBar from "~/components/pages/statistics/StatsFilterBar.vue";
import { AppSettingKey } from "@ministrosfc/shared";
import type { TeamStatPeriodDTO } from "@ministrosfc/shared";
import StatsTableByYear from "../../components/pages/statistics/StatsTableByYear.vue";
import YearSelect from "~/components/pages/statistics/StatsFilters/YearSelect.vue";
import StatsTitle from "~/components/pages/statistics/StatsTitle.vue";
import { useStatsFilters } from "~/composables/useStatsFilters";


const { t } = useI18n();
definePageMeta({
  layout: "statistics",
  middleware: "auth",
  requiresAuth: true,
  // Public while the "Hacer públicas las estadísticas" flag is on (docs/guides/FEATURE_FLAGS.md)
  publicWhenFlag: AppSettingKey.FEATURE_STATISTICS_PUBLIC,
});
useHead({ title: t("statisticsYears.estadisticasPorAno") });

const { $api } = useNuxtApp();
const { year: yearFilter, filters } = useStatsFilters();

const { data, pending, refresh } = await useAsyncData(
  "team-by-year",
  () =>
    $api<{ data: TeamStatPeriodDTO[] }>("/api/v1/statistics/team/by-year", {
      query: {
        ...(filters.value.year ? { year: filters.value.year } : {}),
        ...(filters.value.tournament
          ? { tournamentName: filters.value.tournament }
          : {}),
      },
    }),
  { server: false },
);

const rows = computed(() => data.value?.data ?? []);
watch(
  () => JSON.stringify(filters.value),
  () => refresh(),
);
</script>

<template>
  <div>
    <StatsTitle>{{ t("common.porAno") }}</StatsTitle>
    <StatsFilterBar>
      <StatsField :label="t('common.ano')"><YearSelect v-model="yearFilter" /></StatsField>
    </StatsFilterBar>
    <StatsTableByYear :rows="rows" :loading="pending" />
  </div>
</template>
