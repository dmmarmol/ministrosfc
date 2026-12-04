import { usePwaInstall } from "~/composables/usePwaInstall";

/**
 * Listens for the install events as early as possible (spec 038): the browser fires
 * `beforeinstallprompt` once, possibly before any component mounts. All logic lives in
 * `usePwaInstall`; this plugin only connects it to the browser. The service worker itself is
 * registered by @vite-pwa/nuxt.
 */
export default defineNuxtPlugin(() => {
  const pwa = usePwaInstall();
  pwa.sync();

  window.addEventListener("beforeinstallprompt", pwa.capturePrompt);
  window.addEventListener("appinstalled", pwa.markInstalled);
  window
    .matchMedia?.("(display-mode: standalone)")
    ?.addEventListener("change", pwa.sync);
});
