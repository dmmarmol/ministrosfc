<script setup lang="ts">
import { useStatisticsAccess } from "~/composables/useStatisticsAccess";


const { t } = useI18n();
const { canViewFullStatistics, statisticsPublic } = useStatisticsAccess();

const links = computed(() => [
  { to: "/statistics", label: t("common.general"), exact: true },
  { to: "/statistics/top-scorers?playerStatus=ACTIVE", label: t("common.goleadores"), match: "/statistics/top-scorers" },
  ...(canViewFullStatistics.value
    ? [
        { to: "/statistics/players", label: t("common.jugadores"), match: "/statistics/players" },
        { to: "/statistics/rivals", label: t("common.rivales"), match: "/statistics/rivals" },
        { to: "/statistics/years", label: t("common.porAno"), match: "/statistics/years" },
        { to: "/statistics/tournaments", label: t("common.porTorneo"), match: "/statistics/tournaments" },
      ]
    : []),
]);
const route = useRoute();
const isActive = (l: { exact?: boolean; match?: string; to: string }) =>
  l.exact ? route.path === l.to : route.path.startsWith(l.match ?? l.to);

// Read when the visitor taps, so it is the final page title (spec 037).
const pageTitle = () => document.title;
</script>

<template>
  <nav :aria-label="t('common.estadisticas')" class="border-b-[3px] border-[var(--sheet-ink)] bg-[var(--sheet-paper)]">
    <div class="mx-auto flex max-w-5xl items-center px-4">
      <ul class="flex min-w-0 flex-wrap">
        <li v-for="l in links" :key="l.label" class="shrink-0">
          <NuxtLink
            :to="l.to"
            class="block border-b-4 px-2.5 py-3 text-xs font-bold uppercase tracking-[0.06em] no-underline"
            :class="
              isActive(l)
                ? 'border-[var(--sheet-blue)] text-[var(--sheet-ink)]'
                : 'border-transparent text-[var(--sheet-blue)] hover:underline'
            "
            :aria-current="isActive(l) ? 'page' : undefined"
            >{{ l.label }}</NuxtLink
          >
        </li>
      </ul>
      <!-- Only while statistics are public: a recipient who is not signed in could not open the link. -->
      <UiShareButton v-if="statisticsPublic" :title="pageTitle" class="ml-auto shrink-0" />
    </div>
  </nav>
</template>
