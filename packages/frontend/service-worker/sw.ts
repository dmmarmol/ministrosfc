import messages from "../i18n/locales/es.json";
import { handleActivate, handleFetch, handleMessage, type WorkerDeps } from "./handlers";
import { renderOfflineHtml } from "./offline";

/**
 * Service worker of the installable app (spec 038). Built and registered by @vite-pwa/nuxt
 * (`strategies: "buildSW"`); the rules live in `rules.ts` and `handlers.ts` so they can be tested.
 * It has no Workbox imports on purpose (research D1).
 */
// Type-only global of the worker scope (the DOM lib has no `ServiceWorkerGlobalScope`).
// eslint-disable-next-line no-undef
declare const self: ServiceWorkerGlobalScope;

const deps: WorkerDeps = {
  caches: self.caches,
  fetch: (request) => self.fetch(request),
  offlineHtml: renderOfflineHtml(messages.offline),
};

// Nothing to store up front: pages and files are kept as the visitor uses them.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(handleActivate(deps).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const response = handleFetch(event.request, deps);
  if (response) event.respondWith(response);
});

self.addEventListener("message", (event) => {
  event.waitUntil(handleMessage(event.data, deps));
});
