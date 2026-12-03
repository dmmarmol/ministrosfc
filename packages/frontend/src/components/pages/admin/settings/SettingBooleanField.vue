<script setup lang="ts">
import { computed } from "vue";
import type { BooleanAppSettingDTO } from "@ministrosfc/shared";
import { ADMIN_SETTING_I18N_SCOPE } from "./settingI18n";

/**
 * One boolean setting (feature flag): a switch with a label and a help text.
 * Toggling saves right away (emits `save`); the switch is disabled while the
 * save is in flight and shows the stored value, so it never reflects a value
 * the server has not stored.
 */
const props = defineProps<{
  setting: BooleanAppSettingDTO;
  saving?: boolean;
}>();

const emit = defineEmits<{
  (e: "save", value: boolean): void;
}>();

const { t } = useI18n();

const scope = computed(() => ADMIN_SETTING_I18N_SCOPE[props.setting.key]);
const switchId = computed(() => `setting-${props.setting.key}`);

function onToggle(value: boolean) {
  if (props.saving) return;
  emit("save", value);
}
</script>

<template>
  <div>
    <USwitch
      :id="switchId"
      :model-value="props.setting.value"
      :disabled="props.saving"
      :label="t(`${scope}.label`)"
      :description="t(`${scope}.help`)"
      @update:model-value="onToggle"
    />
  </div>
</template>
