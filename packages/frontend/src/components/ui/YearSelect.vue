<script setup lang="ts">
/**
 * Year filter: "Todos" (empty string) followed by the given years in the order
 * received. The caller decides which years exist; this only renders them.
 */
const props = defineProps<{
  years: readonly number[];
  label?: string;
  id?: string;
}>();

const model = defineModel<string>({ default: "" });

const { t } = useI18n();
// Prop defaults are hoisted and cannot call t(), so the fallbacks live here.
const labelText = computed(() => props.label ?? t("schedule.anio"));
const controlId = computed(() => props.id ?? "year");
</script>

<template>
  <label class="block" :for="controlId">
    <span class="sheet-label">{{ labelText }}</span>
    <select :id="controlId" v-model="model" class="sheet-field mt-1">
      <option value="">{{ t("common.todos") }}</option>
      <option v-for="year in years" :key="year" :value="String(year)">
        {{ year }}
      </option>
    </select>
  </label>
</template>
