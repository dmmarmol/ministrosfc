# Research: Installable App (WebAPK) and Install Banner

No `NEEDS CLARIFICATION` remained after `/speckit.clarify`; these are the technical decisions the plan rests on.

## D1. `@vite-pwa/nuxt` 2.0.5 with the `buildSW` strategy and our own `sw.ts`

- **Decision**: add `@vite-pwa/nuxt` (exact version `2.0.5`) as a frontend dependency. It generates the manifest, registers the worker and precaches the hashed assets; the worker logic lives in our own `service-worker/sw.ts`, built with `strategies: "buildSW"`.
- **Rationale**: verified on 2026-12-04: it installs without peer conflicts on Nuxt 4.4.2 and a full `nuxt build` emits `manifest.webmanifest` and `sw.js` (the `@nuxt/kit ^4.7` range was not a problem; the project already resolves several `@nuxt/kit` copies). It removes hand-rolled manifest, registration and precache code. The privacy rules (FR-015) still need our own logic (never store requests with `Authorization`, purge statistics on message), which fits `buildSW`.
- **Alternatives**: hand-written `public/sw.js` (no dependency, but we own manifest, registration and precache code); `generateSW` (cannot express the `Authorization` and purge rules); the `injectManifest` strategy (v2 rejects TypeScript and static worker files, so it does not fit a custom worker).
- **Install prompt**: the module also handles `beforeinstallprompt` (`client.installPrompt`). We turn that off (`pwa.client.installPrompt: false`) because our own `usePwaInstall` owns the prompt, the cooldown and the hint, and two listeners would both call `preventDefault`.
- **Spike result (T002, 2026-12-04)**: the broken output came from importing `workbox-precaching` in `sw.ts`: that package is not installed, so the bundler left an external `import` and emitted `importScripts("./workbox-precaching")` for a file that does not exist. Fix: the worker has **no Workbox imports** (plain TypeScript using the service worker globals), and the module bundles it to a self-contained classic script. Working options: `strategies: "buildSW"`, `srcDir: "service-worker"`, `filename: "sw.js"` (the destination must end in `.js`, while `buildSW.swSrc` is `service-worker/sw.ts`), `registerType: "autoUpdate"`, `client.installPrompt: false`. The root layout must render `<NuxtPwaAssets />` (in `app.vue`) or no `<link rel="manifest">` is emitted. Verified with `nuxt build` and a production preview in Chrome: `/sw.js` activated, scope `/`, controlling the page, manifest link present, no console errors. Precaching of build assets is not used: hashed `/_nuxt/**` files are stored at runtime on first use.

## D2. Manifest and icons

- **Decision**: the manifest is declared in `nuxt.config.ts` (`pwa.manifest`) and emitted by the module as `/manifest.webmanifest`, linked automatically. Members: `name` "Ministros FC", `short_name` "Ministros", `start_url` `/`, `scope` `/`, `display` `standalone`, `lang` `es-AR` (the module default `en` is wrong), colours from `--sheet-*` tokens (`background_color` = paper, `theme_color` = ink; the module defaults are wrong), and icons 192, 512 and a maskable 512. A 180px `apple-touch-icon` plus `apple-mobile-web-app-capable`/title meta cover iOS. Icons are generated once from `public/images/ministrosfc_logo.jpeg` and committed under `public/icons/` (the module's own asset generator is not used, to avoid its peer dependency).
- **Rationale**: Chrome grants a WebAPK on Android when the manifest has name, icons 192 and 512, `start_url`, a standalone display mode and a fetch-handling service worker, served over HTTPS. Committed PNGs avoid a build-time image dependency.
- **Alternatives**: generate icons at build (adds `sharp` pipeline); SVG-only icons (not accepted by iOS).

## D3. Install detection and the three modes

- **Decision**: a pure `getInstallMode()` returns `native` (a `beforeinstallprompt` event was captured), `hint` (iOS Safari/WebKit browsers, or Firefox on Android, and not standalone) or `none`. Standalone means `matchMedia("(display-mode: standalone)")` or `navigator.standalone === true`; `appinstalled` hides the banner at once. iPadOS reporting a Mac user agent is detected with `maxTouchPoints > 1`.
- **Rationale**: `beforeinstallprompt` fires once and early (possibly before any component mounts), so a client plugin must capture it in shared state. A Chromium browser that never fires it (criteria unmet) gets `none`, not the hint, because the hint would be wrong there (spec edge case). Desktop Safari/Firefox get `none` (spec story 3, scenario 3).
- **Alternatives**: showing the hint on every non-firing browser (misleading); feature-detecting `BeforeInstallPromptEvent` only (cannot identify iOS).

## D4. Dismissal storage and cooldown

- **Decision**: new `SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT = "installBannerDismissedAt"`, value a positive integer (epoch ms). `isCoolingDown(dismissedAt, now, 15 days)` is true only when `0 <= now - dismissedAt < 15 days`; absent, malformed or future values mean "not dismissed" (spec FR-007). Cancelling the native dialog (`userChoice.outcome === "dismissed"`) writes the same key. One key serves banner and hint.
- **Rationale**: the project forbids other preference storage; the cookie lives one year and is already read during SSR. A timestamp (not a boolean) is needed for the cooldown; wrong-type values are dropped by the existing parser.
- **Alternatives**: store an expiry date (cannot change the cooldown without migrating); separate keys for banner and hint (two cooldowns to explain).

## D5. Banner placement without layout shift

- **Decision**: `UiInstallBanner` is client-only (inside `<ClientOnly>`), `position: fixed` at the bottom with `safe-area-inset-bottom`, wrapper `pointer-events-none` and the alert `pointer-events-auto`. It is rendered by `pages/index.vue` only.
- **Rationale**: a fixed element takes no space in the flow, so CLS is 0 whenever the event arrives; no overlay, focus trap or scroll lock, so the page behind stays usable (FR-011). It is client-only because every input (event, standalone, UA) exists only in the browser, which also avoids hydration mismatch.
- **Alternatives**: in-flow banner with reserved height (permanent blank gap for most visitors); `UToast` (auto-dismiss semantics, but the spec asks for `UAlert`).

## D6. Offline caching strategy and privacy (public pages only)

- **Decision** (see [contracts/service-worker.md](./contracts/service-worker.md)):
  - Navigations (HTML, GET, same-origin): network-first with a 3 s timeout, fall back to the stored page, then to a generated offline page. Never cached: `/admin/**`, `/profile/**`, `/login`, `/register`, `/auth/**`, `/logout`, `/games/*/signup`, and any response that is not `200` or was redirected.
  - Content-addressed files `/_nuxt/**`, `/_i18n/**` (the Spanish messages, fetched at runtime; without them a stored page shows raw keys), `/_fonts/**` and `/icons/**`: cache-first.
  - API GET (`apiBaseUrl`, cross-origin): network-first; stored only on `200` and only when the request has no `Authorization` header. A request with `Authorization` is never stored nor served from storage (network only; offline it fails and the page shows the offline message). Never stored either way: `/api/v1/auth/**`, `/api/v1/users/**`, admin and profile endpoints, `/api/v1/settings`, any non-GET.
  - No sign-out wipe is needed: nothing private is ever stored, and cached HTML is rendered without credentials.
  - Message `PURGE_STATISTICS` (sent when the public-statistics setting is seen as off) deletes cached entries whose path matches the statistics, players, games and rival data URLs, in both the HTML and API caches.
- **Rationale**: SSR output is rendered anonymously (credentials resolve on the client), so stored HTML and anonymous API responses are public by construction; signed-in traffic is simply left out (user decision on 2026-12-04, which replaces the earlier private-cache design). That also settles the contact-details question: whatever a signed-in response carries (for example a player's phone) is never stored. Network-first keeps content fresh and makes new deployments win automatically (FR-015, story 5 scenario 6).
- **Alternatives**: stale-while-revalidate for pages (shows outdated data while online); a per-account private cache wiped on sign-out (rejected: more code, and the stored data is not worth the privacy risk); cache-everything (violates SC-009).

## D7. Offline indication

- **Decision**: `useOnlineStatus()` (`navigator.onLine` plus `online`/`offline` events) feeds `UiOfflineNotice` in the `sheet` layout, a thin strip saying the data shown may be out of date. The page for anything the worker cannot open is **generated inside the worker** (`service-worker/offline.ts`) from the `offline.*` keys of `es.json`: a self-contained HTML page with the message "En este momento no puedes ver datos porque estás sin conexión" and a retry button.
- **Rationale**: the spec asks for "marked as possibly out of date" and a clear message. A first design served the app's own `/offline` page; a browser check showed that the app then fails to hydrate (the HTML belongs to another URL, and that page's script files are not stored). A generated page needs nothing else, and building it from `es.json` keeps one source for the copy (the bundler keeps only the `offline` keys: the built `sw.js` is 3.7 KB).

## D8. Registration and lifecycle

- **Decision**: the module registers the worker (`registerType: "autoUpdate"`, so a new version takes over without a prompt) and `plugins/pwa.client.ts` only captures the install events; production builds and HTTPS dev only. The worker calls `skipWaiting` + `clients.claim` and deletes caches not in the current set.
- **Rationale**: avoids competing with first render; the caches hold only network-first content, so immediate takeover is safe. Dev without HTTPS cannot register (browser rule), which is acceptable.

## D9. Headers and exemptions

- **Decision**: the module serves `/sw.js` and `/manifest.webmanifest`. Nitro already answers `/sw.js` with `Cache-Control: public, max-age=0, must-revalidate` (checked on a production build), so a new version is picked up on the next visit and no route rule is added; `Service-Worker-Allowed` is not needed because the scope is the root. `isExemptPath` in `server/utils/bot-protection.ts` already exempts `/_nuxt/` and the `.js` and `.png` extensions (so `/sw.js` and `/icons/**`); only `.webmanifest` is added, which also covers the robots-tag exemption (same function). Indexing rules are unchanged: the worker and manifest are not HTML pages, `/offline` stays `noindex`.
