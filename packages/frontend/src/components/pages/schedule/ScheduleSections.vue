<script setup lang="ts">
import type { Game } from "@ministrosfc/shared";
import GameLine from "~/components/pages/schedule/GameLine.vue";

export interface ScheduleSection {
  key: "upcoming" | "past";
  title: string;
  groups: { key: string; label: string; items: Game[] }[];
  count: number;
  empty: string;
}

defineProps<{
  sections: ScheduleSection[];
  /** Games requested per section; `null` when there is no cap (Todos). */
  limit: number | null;
  /** A rival or year filter is active (changes the empty-state copy). */
  filtered: boolean;
}>();

const { t } = useI18n();
</script>

<template>
  <section
    v-for="sec in sections"
    :key="sec.key"
    class="mt-8"
    :aria-labelledby="`sec-${sec.key}`"
  >
    <UiSheetBand :id="`sec-${sec.key}`" :count="sec.count" count-label="partidos">{{ sec.title }}</UiSheetBand>

    <p v-if="!sec.groups.length" class="border-b-[3px] border-[var(--sheet-ink)] bg-[var(--sheet-paper)] px-3 py-4">
      {{ filtered ? t("schedule.noHayPartidosCon") : sec.empty }}
    </p>
    <template v-else>
      <div v-for="grp in sec.groups" :key="grp.key" class="mt-5">
        <h3 class="sheet-display text-2xl">{{ grp.label }}</h3>
        <ul class="mt-1 border-t-[3px] border-[var(--sheet-ink)] bg-[var(--sheet-paper)]">
          <li
            v-for="g in grp.items"
            :key="g.id"
            class="border-b border-[var(--sheet-rule)] px-3"
          >
            <GameLine :game="g" />
          </li>
        </ul>
      </div>
      <p v-if="limit !== null && sec.count >= limit" class="mt-4 text-sm text-[var(--sheet-ink-soft)]">
        {{ t(sec.key === "upcoming" ? "schedule.limitUpcoming" : "schedule.limitRecent", { limit }) }}
      </p>
    </template>
  </section>
</template>
