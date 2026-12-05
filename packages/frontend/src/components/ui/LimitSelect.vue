<script setup lang="ts">
import { OPTION_FILTER_ALL } from "@ministrosfc/shared";

/**
 * "Cantidad" select: how many items to show (25, 50, 100 or all). One component
 * so the schedule and the admin player games list offer identical options.
 */
const props = defineProps<{ id?: string }>();

const model = defineModel<string>({ default: "50" });

const { t } = useI18n();
// Prop defaults are hoisted and cannot call t(); the id fallback lives here.
const controlId = computed(() => props.id ?? "limit");
</script>

<template>
  <label class="block" :for="controlId">
    <span class="sheet-label">{{ t("schedule.cantidad") }}</span>
    <select :id="controlId" v-model="model" class="sheet-field mt-1">
      <option value="25">25</option>
      <option value="50">50</option>
      <option value="100">100</option>
      <option :value="OPTION_FILTER_ALL">{{ t("common.todos") }}</option>
    </select>
  </label>
</template>
