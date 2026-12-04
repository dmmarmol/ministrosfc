# Installable app and offline support (spec 038)

The site can be installed as an app (a WebAPK on Android, "Add to Home Screen" on iOS) and keeps the
public pages a visitor already opened available without a connection. Everything lives in
`packages/frontend`; the CMS and `@ministrosfc/shared` are not involved.

## Pieces

| Piece | File | What it does |
|-------|------|--------------|
| Module | `nuxt.config.ts` (`pwa`) | `@vite-pwa/nuxt` 2.0.5 (pinned). Emits `/manifest.webmanifest`, builds and registers the worker (`registerType: "autoUpdate"`). `client.installPrompt` is **off**: our composable owns the prompt. |
| Manifest | `nuxt.config.ts` (`pwa.manifest`), `public/icons/` | Name, colours (same values as `--sheet-paper` / `--sheet-ink`, checked by `tests/unit/pwa-manifest.test.ts`), icons 192, 512 and maskable 512, `apple-touch-icon`. `<NuxtPwaAssets />` in `app.vue` renders the `<link rel="manifest">`. |
| Install state | `composables/usePwaInstall.ts`, `plugins/pwa.client.ts`, `utils/pwaInstall.ts` | Captures `beforeinstallprompt` early, knows whether the app runs installed, decides `native` / `hint` / `none` and whether the banner is `visible`. |
| Banner | `components/ui/InstallBanner.vue` (`UiInstallBanner`, mounted in `pages/index.vue`) | Nuxt UI `UAlert`, fixed to the bottom (no layout shift, page behind stays usable). |
| Service worker | `service-worker/` (`sw.ts`, `handlers.ts`, `rules.ts`, `offline.ts`, `messages.ts`) | Offline rules, below. |
| Offline strip | `components/ui/OfflineNotice.vue`, `composables/useOnlineStatus.ts` | "Sin conexión: los datos que ves pueden no estar actualizados." in the `sheet` layout. |

## The install banner

- Shown on the home page only, when: the browser can install the site (a captured install prompt, or iOS
  and Firefox for Android where a hint explains "Add to Home Screen"), the app is not installed, and no
  dismissal is younger than **15 days**. Desktop Safari and Firefox, and Chromium without a prompt, show nothing.
- Dismissing it (or cancelling the browser's install dialog) stores `installBannerDismissedAt` (epoch
  milliseconds) in the `mfc-settings` cookie: see [SETTINGS_COOKIE.md](./SETTINGS_COOKIE.md). A missing,
  malformed or future value counts as "never dismissed".
- It is client-only and `fixed`, so it adds no layout shift; the wrapper lets clicks through.

## Offline rules (what the service worker stores)

Only **public** things are ever stored, in one cache, `mfc-public-v1`:

- public pages (network first, 3 s timeout, then the stored copy), anonymous API `GET` answers, and
  content-addressed files (`/_nuxt/`, `/_i18n/`, `/_fonts/`, `/icons/`, cache first);
- **never** a request that carries an `Authorization` header, nor `/admin`, `/profile`, `/login`,
  `/register`, `/auth`, `/logout`, `/games/*/signup`, `/api/v1/auth|users|admin|settings`, nor a non-GET,
  nor an answer that is not a plain `200`;
- when nothing can answer a navigation, a self-contained page (`service-worker/offline.ts`, built from the
  `offline.*` keys in `es.json`) says "En este momento no puedes ver datos porque estás sin conexión".

Because the server renders every page without credentials, stored pages and anonymous answers hold only
what any visitor sees. **Keep it that way**: if a page ever renders per-user data on the server, it must be added
to the deny list in `service-worker/rules.ts`.

`usePublicSettings()` sends `PURGE_STATISTICS` to the worker when the server says the statistics are no longer
public (`features.statisticsPublic` off), which deletes stored statistics, player, game and tournament pages and
answers. Nothing needs wiping on sign-out, because nothing signed-in is stored.

## Testing

- Unit: `npx vitest run service-worker src/utils src/composables src/components/ui` (the worker rules and
  handlers take `caches` and `fetch` as arguments, so they run without a browser).
- Service workers do not run in `nuxt dev`. For a real check build and serve the production output
  (`npx nuxt build`, then `PORT=5111 node .output/server/index.mjs`), open it in Chrome, visit a page, reload,
  then stop the server: visited public pages still open, others show the offline page.
- E2E: `E2E_PWA_BASE_URL=http://localhost:5111 npm run test:e2e:pwa` in `packages/frontend`.
- Installability: Chrome DevTools, Application, Manifest; Lighthouse for CLS and the installability audit.
  [quickstart](../../specs/038-generate-webapk/quickstart.md) lists the manual device checks.

## Gotchas

- The worker must have **no Workbox imports**: the module bundles `sw.ts` and an unresolved import leaves an
  `importScripts()` for a file that does not exist (research D1). `filename` in `pwa` must end in `.js`.
- Bump nothing by hand: `autoUpdate` swaps in a new worker and reloads the page; `activate` removes caches whose
  name is not in `CACHE_NAMES`. Rename `mfc-public-v1` only to force every visitor to start from empty.
- Not stored on purpose: SPA navigations to a page the visitor never opened (its script file is missing offline).
