<script setup lang="ts">
import {
  OPTION_FILTER_ALL,
  Position,
  PositionDisplayName,
  PlayerStatus,
} from "@ministrosfc/shared";

const { t } = useI18n();

// Each control id is also its URL query param name (spec 024).
const search = defineModel<string>("search", { required: true });
const positionFilter = defineModel<string>("positionFilter", { required: true });
const statusFilter = defineModel<string>("statusFilter", { required: true });

const positions = Object.values(Position).map((value) => ({
  value,
  label: PositionDisplayName[value],
}));
</script>

<template>
  <form
    class="mt-5 grid gap-3 border-y-[3px] border-[var(--sheet-ink)] py-4 sm:grid-cols-[1fr_auto_auto]"
    role="search"
    @submit.prevent
  >
    <label class="block" for="search">
      <span class="sheet-label">{{ t("roster.buscarJugador") }}</span>
      <input
        id="search"
        v-model="search"
        type="search"
        :placeholder="t('roster.nombreOApodo')"
        class="sheet-field mt-1"
      />
    </label>
    <label class="block" for="positionFilter">
      <span class="sheet-label">{{ t("roster.posicion") }}</span>
      <select id="positionFilter" v-model="positionFilter" class="sheet-field mt-1">
        <option value="">{{ t("common.todas") }}</option>
        <option v-for="p in positions" :key="p.value" :value="p.value">
          {{ p.label }}
        </option>
      </select>
    </label>
    <label class="block" for="statusFilter">
      <span class="sheet-label">{{ t("common.estado") }}</span>
      <select id="statusFilter" v-model="statusFilter" class="sheet-field mt-1">
        <option :value="PlayerStatus.ACTIVE">{{ t("common.activos") }}</option>
        <option :value="PlayerStatus.INACTIVE">{{ t("common.inactivos") }}</option>
        <option :value="OPTION_FILTER_ALL">{{ t("common.todos") }}</option>
      </select>
    </label>
  </form>
</template>
