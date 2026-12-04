<script setup lang="ts">
import { computed } from "vue";
import { usePwaInstall } from "~/composables/usePwaInstall";
import { InstallHint, InstallMode } from "~/utils/pwaInstall";

/**
 * Invitation to install the app (spec 038), or, where the browser has no install dialog (iOS,
 * Firefox for Android), a hint about "Add to Home Screen". Shown on the home page only, and only while
 * `usePwaInstall().visible` is true: the browser can install the site, the app is not installed
 * yet and no dismissal is younger than 15 days.
 *
 * - Client only: every input (install event, installed window, user agent) exists only in the
 *   browser.
 * - Fixed to the bottom of the screen, so it takes no space in the flow (no layout shift) and
 *   the page behind it stays usable: the wrapper lets clicks through, only the alert catches them.
 * - Not a modal: no overlay, no focus trap, no scroll lock.
 */
const { t } = useI18n();
const pwa = usePwaInstall();

const isNative = computed(() => pwa.mode.value === InstallMode.NATIVE);

// Browsers without a native prompt (iOS, Firefox for Android) get instructions instead.
const title = computed(() =>
  isNative.value ? t("install.title") : t("install.hintTitle"),
);
const description = computed(() => {
  if (isNative.value) return t("install.description");
  return pwa.hint.value === InstallHint.IOS
    ? t("install.hintIos")
    : t("install.hintAndroidFirefox");
});

const actions = computed(() =>
  isNative.value
    ? [
        {
          label: t("install.action"),
          color: "neutral" as const,
          variant: "solid" as const,
          onClick: () => pwa.install(),
        },
      ]
    : [],
);
</script>

<template>
  <ClientOnly>
    <div
      v-if="pwa.visible.value"
      data-testid="install-banner"
      class="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <UAlert
        color="neutral"
        variant="outline"
        class="pointer-events-auto w-full max-w-xl bg-sheet-paper text-sheet-ink shadow-lg"
        :title="title"
        :description="description"
        :actions="actions"
        :close="{ 'aria-label': t('install.dismiss') }"
        @update:open="pwa.dismiss()"
      />
    </div>
  </ClientOnly>
</template>
