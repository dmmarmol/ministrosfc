<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { IntegerAppSettingDTO } from "@ministrosfc/shared";
import { ADMIN_SETTING_I18N_SCOPE } from "./settingI18n";

/**
 * One integer setting: Spanish label and help, a bounded number input and a
 * save button that stays disabled while the value is invalid or unchanged.
 */
const props = defineProps<{
  setting: IntegerAppSettingDTO;
  saving?: boolean;
}>();

const emit = defineEmits<{
  (e: "save", value: number): void;
}>();

const { t } = useI18n();

const scope = computed(() => ADMIN_SETTING_I18N_SCOPE[props.setting.key]);
const inputId = computed(() => `setting-${props.setting.key}`);

// UInput type="number" emits a number (undefined when cleared), a plain input a string
const draft = ref<string | number | undefined>(props.setting.value);
watch(
  () => props.setting.value,
  (value) => {
    draft.value = value;
  },
);

const parsed = computed(() => {
  const raw = String(draft.value ?? "").trim();
  if (raw === "") return null;
  const value = Number(raw);
  const valid =
    Number.isInteger(value) &&
    value >= props.setting.min &&
    value <= props.setting.max;
  return valid ? value : null;
});

const isInvalid = computed(() => parsed.value === null);
const isUnchanged = computed(() => parsed.value === props.setting.value);
const canSave = computed(
  () => !isInvalid.value && !isUnchanged.value && !props.saving,
);

function onSubmit() {
  if (!canSave.value || parsed.value === null) return;
  emit("save", parsed.value);
}
</script>

<template>
  <form class="space-y-2" @submit.prevent="onSubmit">
    <label class="block text-sm font-medium" :for="inputId">
      {{ t(`${scope}.label`) }}
    </label>
    <p class="text-xs text-gray-500">{{ t(`${scope}.help`) }}</p>
    <div class="flex items-start gap-2">
      <UInput
        :id="inputId"
        v-model="draft"
        type="number"
        inputmode="numeric"
        :min="props.setting.min"
        :max="props.setting.max"
        class="w-24"
      />
      <UButton type="submit" :disabled="!canSave" :loading="props.saving">
        {{ t("adminSettings.save") }}
      </UButton>
    </div>
    <p v-if="isInvalid" role="alert" class="text-xs text-red-600">
      {{ t(`${scope}.invalid`) }}
    </p>
  </form>
</template>
