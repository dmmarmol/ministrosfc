<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useToast } from "@nuxt/ui/composables";
import type { AppSettingKey } from "@ministrosfc/shared";
import { useAppSettings } from "~/composables/admin/useAppSettings";
import SettingNumberField from "./SettingNumberField.vue";

/**
 * Every registry setting as an independent field. A new setting needs a
 * registry entry and its i18n keys, not a new page.
 */
const { t } = useI18n();
const toast = useToast();
const { settings, loading, load, save } = useAppSettings();

const loadFailed = ref(false);
const savingKey = ref<AppSettingKey | null>(null);

onMounted(async () => {
  try {
    await load();
  } catch {
    loadFailed.value = true;
  }
});

async function onSave(key: AppSettingKey, value: number) {
  savingKey.value = key;
  try {
    const result = await save(key, value);
    toast.add({
      title: t("adminSettings.saved"),
      description: result.recalculated
        ? t("adminSettings.savedRecalculated")
        : undefined,
      color: "success",
    });
  } catch {
    toast.add({ title: t("adminSettings.saveError"), color: "error" });
  } finally {
    savingKey.value = null;
  }
}
</script>

<template>
  <div class="space-y-6">
    <p v-if="loadFailed" role="alert" class="text-sm text-red-600">
      {{ t("adminSettings.loadError") }}
    </p>
    <p v-else-if="loading && settings.length === 0" class="text-sm text-gray-500">
      {{ t("common.cargando") }}
    </p>
    <SettingNumberField
      v-for="setting in settings"
      :key="setting.key"
      :setting="setting"
      :saving="savingKey === setting.key"
      @save="(value: number) => onSave(setting.key, value)"
    />
  </div>
</template>
