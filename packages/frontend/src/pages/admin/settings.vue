<script setup lang="ts">
import SettingsList from "~/components/pages/admin/settings/SettingsList.vue";

definePageMeta({
  layout: "admin",
  middleware: "auth",
  requiresAuth: true,
  requiresRole: "admin",
  pageTitle: "Configuración",
});

const { t } = useI18n();
useHead(() => ({ title: `${t("adminSettings.title")} – Administración` }));
</script>

<template>
  <div class="max-w-xl">
    <h2 class="text-lg font-bold text-gray-900 mb-2">
      {{ t("adminSettings.title") }}
    </h2>
    <p class="text-sm text-gray-500 mb-6">
      {{ t("adminSettings.description") }}
    </p>
    <SettingsList />
  </div>
</template>
