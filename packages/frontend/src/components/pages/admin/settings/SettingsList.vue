<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useToast } from "@nuxt/ui/composables";
import { SettingSection, type AppSettingKey } from "@ministrosfc/shared";
import { useAppSettings } from "~/composables/admin/useAppSettings";
import SettingBooleanField from "./SettingBooleanField.vue";
import SettingNumberField from "./SettingNumberField.vue";

/**
 * Every registry setting as an independent field, grouped by section
 * (Jugadores, Feature flags). A new setting needs a registry entry and its
 * i18n keys, not a new page; a new feature flag lands in the Feature flags
 * section by giving it `section: SettingSection.FEATURE_FLAGS`.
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

// Sections keep the enum order whatever order the API returns; empty ones are skipped
const sections = computed(() =>
  Object.values(SettingSection)
    .map((section) => ({
      section,
      settings: settings.value.filter((setting) => setting.section === section),
    }))
    .filter((group) => group.settings.length > 0),
);

async function onSave(key: AppSettingKey, value: number | boolean) {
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
    <section
      v-for="group in sections"
      :key="group.section"
      :aria-labelledby="`settings-section-${group.section}`"
      class="space-y-4"
    >
      <h3
        :id="`settings-section-${group.section}`"
        class="text-sm font-bold uppercase tracking-wide text-gray-700"
      >
        {{ t(`adminSettings.sections.${group.section}`) }}
      </h3>
      <template v-for="setting in group.settings" :key="setting.key">
        <SettingBooleanField
          v-if="setting.type === 'boolean'"
          :setting="setting"
          :saving="savingKey === setting.key"
          @save="(value: boolean) => onSave(setting.key, value)"
        />
        <SettingNumberField
          v-else
          :setting="setting"
          :saving="savingKey === setting.key"
          @save="(value: number) => onSave(setting.key, value)"
        />
      </template>
    </section>
  </div>
</template>
