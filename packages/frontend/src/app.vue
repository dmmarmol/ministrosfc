<script setup lang="ts">
import { es } from "@nuxt/ui/locale";
import { useAuthStore } from "~/stores/auth";

const authStore = useAuthStore();

// Do-not-index by default; only the routes allowlisted in seo-rules.ts are open (spec 037).
useRobotsMeta();

// Tracks page changes for the loading bar each layout shows under its header (spec 037).
usePageNavigationLoading();

// Set default page title
useHead({
  htmlAttrs: { lang: "es-AR" },
  title: "Ministros FC",
  titleTemplate: "%s | Ministros FC",
  // Separate copy of the logo, so the favicon can be swapped on its own.
  link: [
    { rel: "icon", type: "image/jpeg", href: "/favicon.jpeg" },
    // iOS home screen icon and install behaviour (spec 038).
    { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
  ],
  meta: [
    { name: "theme-color", content: "#0b0b12" },
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "Ministros FC" },
  ],
});

// Hydrate auth state from sessionStorage on client mount
onMounted(() => {
  authStore.loadFromStorage();
});
</script>

<template>
  <!-- Spanish locale: Nuxt UI's built-in texts (empty tables, close buttons, ...) -->
  <UApp :locale="es">
    <!-- Web app manifest link (spec 038), emitted by @vite-pwa/nuxt -->
    <NuxtPwaAssets />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
