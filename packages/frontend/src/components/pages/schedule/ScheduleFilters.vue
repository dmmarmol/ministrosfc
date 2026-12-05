<script setup lang="ts">
import LimitSelect from "~/components/ui/LimitSelect.vue";
import YearSelect from "~/components/ui/YearSelect.vue";

/** The schedule's filter bar: Rival, Cantidad (how many games) and Año. */
defineProps<{
  teams: { id: string; name: string }[];
  years: readonly number[];
}>();

const opponent = defineModel<string>("opponent", { default: "" });
const limit = defineModel<string>("limit", { default: "50" });
const year = defineModel<string>("year", { default: "" });

const { t } = useI18n();
</script>

<template>
  <div
    class="mt-4 grid gap-3 border-y-[3px] border-[var(--sheet-ink)] py-4 sm:grid-cols-3"
    role="search"
  >
    <label class="block" for="opponentFilter">
      <span class="sheet-label">{{ t("schedule.rival") }}</span>
      <select id="opponentFilter" v-model="opponent" class="sheet-field mt-1">
        <option value="">{{ t("common.todos") }}</option>
        <option v-for="team in teams" :key="team.id" :value="team.id">
          {{ team.name }}
        </option>
      </select>
    </label>

    <LimitSelect id="limit" v-model="limit" />

    <YearSelect id="year" v-model="year" :years="years" />
  </div>
</template>
