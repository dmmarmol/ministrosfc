---

description: "Task list for 038-generate-webapk"
---

# Tasks: Installable App (WebAPK) and Install Banner

**Input**: Design documents from `/specs/038-generate-webapk/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The constitution requires TDD (Principle IV): write each test first and see it fail before the implementation task.

**Organization**: grouped by user story. All paths are under `packages/frontend/` unless they start with `docs/`, `specs/` or `CHANGELOG.md`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 install from banner (P1) · US2 15-day dismissal (P1) · US3 fallback hint (P2) · US4 installed users (P1) · US5 offline (P2)

---

## Phase 1: Setup

- [x] T001 Add the dependency with the exact version: `npm install -w @ministrosfc/frontend --save-exact @vite-pwa/nuxt@2.0.5`; confirm `package.json` and `package-lock.json` change only for it and that `npm run build:all` still passes
- [x] T002 Spike (research D1 known risk): in `nuxt.config.ts` register `@vite-pwa/nuxt` with `pwa: { strategies: "buildSW", srcDir: "service-worker", filename: "sw.ts", registerType: "autoUpdate", client: { installPrompt: false }, buildSW: { swSrc: "service-worker/sw.ts" } }` and a minimal `service-worker/sw.ts` (Workbox `precacheAndRoute(self.__WB_MANIFEST)`, `skipWaiting`, `clients.claim`); run `nuxt build` + `nuxt preview` over HTTPS and prove in a browser that `/sw.js` installs and activates with no failed `importScripts` and every generated file is served. Fix the worker type / runtime-inlining options until it does, and record the working options in `specs/038-generate-webapk/research.md` D1
- [x] T003 [P] Generate the icon set from `public/images/ministrosfc_logo.jpeg` into `public/icons/`: `icon-192.png` (192x192), `icon-512.png` (512x512), `icon-maskable-512.png` (512x512, logo inside the 80% safe zone on a `--sheet-paper` background) and `apple-touch-icon.png` (180x180); commit the PNGs

- [x] T004 Include the new code in the coverage gate: in `vitest.config.ts` add `service-worker/**/*.ts` to `coverage.include` (it is excluded today only because `src/**` is the sole source glob); keep `src/plugins/**` excluded, so `usePwaInstall.ts` (not `pwa.client.ts`) must hold the install logic

---

## Phase 2: Foundational (blocks every user story)

**Purpose**: manifest, cookie key and install state shared by all stories.

- [x] T005 [P] Write tests in `src/utils/__tests__/settingsCookie.test.ts` (extend): `installBannerDismissedAt` keeps a positive integer; drops `0`, negatives, floats, strings, `NaN` and booleans; unknown keys are still dropped
- [x] T006 Add `SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT = "installBannerDismissedAt"`, its type `number` in `SettingsCookieValues`, and its validator in `SETTINGS_COOKIE_VALIDATORS` in `src/utils/settingsCookie.ts` (validator: `Number.isInteger(v) && v > 0`, per data-model.md)
- [x] T007 [P] Write tests in `src/utils/__tests__/pwaInstall.test.ts` for `INSTALL_BANNER_COOLDOWN_MS = 15 * 24 * 60 * 60 * 1000`; `isCoolingDown(dismissedAt, now)` true only when `0 <= now - dismissedAt < cooldown`, false for `undefined`, exactly 15 days, 16 days and future timestamps; `isStandalone()` (`display-mode: standalone` media query or `navigator.standalone === true`); `getInstallMode({ hasPrompt, userAgent, maxTouchPoints, standalone })` returns `native` when a prompt exists, `hint` for iPhone/iPad/iPadOS (Mac UA with `maxTouchPoints > 1`) and Firefox on Android, `none` for desktop Safari/Firefox, for Chromium without a prompt and when standalone
- [x] T008 Implement `src/utils/pwaInstall.ts` (pure, no Vue) to satisfy T007
- [x] T009 [P] Add i18n messages to `i18n/locales/es.json`: `install.title`, `install.description`, `install.action`, `install.dismiss` (aria-label), `install.hintTitle`, `install.hintIos`, `install.hintAndroidFirefox`, `offline.title`, `offline.noData` ("En este momento no puedes ver datos porque estás sin conexión"), `offline.notice` (strip: the data shown may be out of date), `offline.retry`; Spanish (es-AR) copy, named params only, no hardcoded text elsewhere (`tests/unit/i18n-keys.test.ts` must pass)
- [x] T010 In `nuxt.config.ts` keep `pwa.client.installPrompt: false` (our `usePwaInstall` owns the prompt) and complete the `pwa.manifest` per `contracts/web-app-manifest.md` (`name`, `short_name`, `start_url`, `scope`, `id`, `display: "standalone"`, `lang: "es-AR"`, `background_color` = `--sheet-paper`, `theme_color` = `--sheet-ink`, the three icons) and add the `apple-touch-icon`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title` and `theme-color` entries to `app.head`
- [x] T011 [P] Write a test in `tests/unit/pwa-manifest.test.ts` that the manifest colours in `nuxt.config.ts` equal `--sheet-paper` and `--sheet-ink` in `src/assets/sheet.css`, and that every icon file exists in `public/icons/` with the declared size
- [x] T012 [P] Write tests in `src/composables/__tests__/usePwaInstall.test.ts` (shared state): a captured `beforeinstallprompt` event is stored and its default prevented; `appinstalled` sets `installed`; `visible` is false when `mode` is `none`, when installed, when cooling down, and after dismiss in the same view; `dismiss()` writes `Date.now()` through `useSettingsCookies().set(SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT, …)`
- [x] T013 Implement `src/composables/usePwaInstall.ts` (`useState`-backed: `deferredPrompt`, `installed`, `mode`, `visible`, `install()`, `dismiss()`) and `src/plugins/pwa.client.ts` (listen early for `beforeinstallprompt` and `appinstalled`, run `isStandalone()`), to satisfy T012

**Checkpoint**: manifest valid, state and cookie ready; user stories can start.

---

## Phase 3: User Story 1 - Install from the home-screen banner (P1) 🎯 MVP

**Goal**: a visitor on a supporting browser sees the banner on `/`, taps Install and gets the native dialog.

**Independent Test**: Android Chrome: open `/`, tap Install, accept, launch from the app drawer (quickstart section 3, steps 1-2).

- [x] T014 [P] [US1] Write component tests in `src/components/ui/__tests__/InstallBanner.test.ts`: renders a Nuxt UI `UAlert` with the `install.title`/`install.description` copy when `mode` is `native` and `visible`; the action button calls `install()`; accepting hides the banner; cancelling the native dialog writes the dismissal (spec US1 scenario 4); wrapper is `fixed` with `pointer-events-none` and the alert `pointer-events-auto`; renders nothing when not `visible`
- [x] T015 [US1] Extend `usePwaInstall.install()` in `src/composables/usePwaInstall.ts`: call `deferredPrompt.prompt()`, await `userChoice`, clear the prompt (it can only be used once), on `dismissed` call `dismiss()`, on `accepted` set `installed`
- [x] T016 [US1] Create `src/components/ui/InstallBanner.vue` (`UiInstallBanner`): `<ClientOnly>`, `UAlert` with `UButton` install action and close control, `fixed` bottom with `safe-area-inset-bottom`, only `--sheet-*` colours/`sheet-*` classes per `packages/frontend/DESIGN.md`, copy through `t()`
- [x] T017 [US1] Mount `<UiInstallBanner />` in `src/pages/index.vue` (home page only; keep `definePageMeta({ public: true, layout: "sheet" })` unchanged) and add a test in `src/pages/__tests__/` that the banner is present on the home page and not rendered on `schedule.vue`

**Checkpoint**: MVP installable and offering the install on `/`.

---

## Phase 4: User Story 2 - Dismissed banner stays hidden for 15 days (P1)

**Goal**: dismissal persists across restarts for 15 days.

**Independent Test**: dismiss, reload and restart: hidden; set the stored value to 16 days ago: shown again (quickstart section 3, steps 3-4).

- [x] T018 [P] [US2] Write tests in `src/components/ui/__tests__/InstallBanner.test.ts` (extend): the dismiss control writes `installBannerDismissedAt` and hides the banner at once; with a cookie value of 14 days ago it is not rendered; 16 days ago it is rendered; a future value, a string and a missing value all render it (spec FR-007)
- [x] T019 [US2] Wire the dismiss control and the cooldown into `visible` in `src/composables/usePwaInstall.ts` and `src/components/ui/InstallBanner.vue` using `isCoolingDown` and `useSettingsCookies().get(...)` only (no `localStorage`, no `useCookie`, no `document.cookie`)
- [x] T020 [P] [US2] Update `docs/guides/SETTINGS_COOKIE.md`: add the `installBannerDismissedAt` row (number, epoch ms, absent means never dismissed, 15-day cooldown) to the key table and list `UiInstallBanner` under "Current users"

---

## Phase 5: User Story 4 - Installed users never see the banner (P1)

**Goal**: no banner inside the installed app or right after installing.

**Independent Test**: open the installed app: no banner even with no cookie; install while the banner is visible: it disappears without reload (quickstart section 3, step 2).

- [x] T021 [P] [US4] Write tests in `src/components/ui/__tests__/InstallBanner.test.ts` (extend) and `src/composables/__tests__/usePwaInstall.test.ts` (extend): standalone display mode renders neither banner nor hint; `appinstalled` fired while visible hides the banner without a remount; a second `beforeinstallprompt` after installing does not show it again
- [x] T022 [US4] Handle standalone and `appinstalled` in `src/plugins/pwa.client.ts` and `src/composables/usePwaInstall.ts` (listen to `matchMedia("(display-mode: standalone)")` changes too) to satisfy T021

---

## Phase 6: User Story 3 - Fallback hint on browsers without install prompt (P2)

**Goal**: iOS Safari and Firefox Android users see how to add the site from the browser menu.

**Independent Test**: open `/` in Safari on iOS: hint without Install button; dismiss follows the 15-day rule; desktop Safari/Firefox show nothing (quickstart section 4).

- [x] T023 [P] [US3] Write tests in `src/components/ui/__tests__/InstallBanner.test.ts` (extend): mode `hint` renders a `UAlert` with the platform text (`install.hintIos` on iOS, `install.hintAndroidFirefox` on Firefox Android) and no install button; the dismiss control applies the same cooldown; mode `none` renders nothing
- [x] T024 [US3] Render the hint variant in `src/components/ui/InstallBanner.vue` using `getInstallMode()` from `src/utils/pwaInstall.ts` (platform text chosen from the user agent, no Install button)

---

## Phase 7: User Story 5 - Basic use offline after the first visit (P2)

**Goal**: previously visited public pages open offline; anything private or never visited shows "En este momento no puedes ver datos porque estás sin conexión" (clarification: nothing private is ever stored).

**Independent Test**: visit public pages online, go offline, reload (they open); open a signed-in-only page and a never-visited page (message shown); turn the statistics flag off and check (quickstart section 5).

- [x] T025 [P] [US5] Write tests in `service-worker/__tests__/rules.test.ts` for the helpers in `contracts/service-worker.md`: `isDeniedPath` (true for `/admin/**`, `/profile/**`, `/login`, `/register`, `/auth/**`, `/logout`, `/games/*/signup`, `/api/v1/auth/**`, `/api/v1/users/**`, `/api/v1/admin/**`, `/api/v1/settings`; false for `/`, `/schedule`, `/games/123`), `isStorable(request)` (false for any request with an `Authorization` header and for non-GET; true for an anonymous GET), `isStatisticsPath` (`/statistics`, `/players`, `/games`, `/tournaments` and the matching `/api/v1/...` paths), `shouldStore(response)` (only status 200 and not redirected)
- [x] T026 [US5] Implement `service-worker/rules.ts` (pure) to satisfy T025
- [x] T027 [P] [US5] Write tests for the worker in `service-worker/__tests__/sw.test.ts` with a faked `caches`/`fetch`: navigation falls back to the stored page then to the generated offline page when the network fails or exceeds 3 s; a denied path is never stored nor served from storage; a request with `Authorization` is never stored nor served from storage; `PURGE_STATISTICS` removes matching entries from `mfc-public-v1` and keeps the others; non-GET passes through untouched; no cache named `mfc-private-v1` is ever created
- [x] T028 [US5] Implement `service-worker/handlers.ts` (fetch routing and message handling, with `caches`/`fetch` passed in so it can be tested) and `service-worker/sw.ts` (wires the events) per `contracts/service-worker.md` (no Workbox imports, see research D1; `/offline` and icons stored in `mfc-shell-v1` on install, routing table, `message` handler, delete unknown caches on activate), importing `service-worker/rules.ts`
- [x] T029 [P] [US5] Write tests in `src/utils/__tests__/serviceWorker.test.ts`: `purgeStatistics()` posts `{ type: "PURGE_STATISTICS" }` to the controller, and does nothing (no throw) without a controller or without service worker support
- [x] T030 [US5] Implement `src/utils/serviceWorker.ts` to satisfy T029
- [x] T031 [P] [US5] Write a test in `src/composables/__tests__/usePublicSettings.test.ts` (extend) that `features.statisticsPublic` turning `false` calls `purgeStatistics()` once and `true` does not
- [x] T032 [US5] Call `purgeStatistics()` from the settings handling in `src/composables/usePublicSettings.ts` to satisfy T031 (no change to `src/stores/auth.ts`: nothing private is stored, so sign-out needs no wipe)
- [x] T033 [P] [US5] Write tests in `src/composables/__tests__/useOnlineStatus.test.ts` (initial `navigator.onLine`, reacts to `online`/`offline` events, removes listeners on unmount) and `src/components/ui/__tests__/OfflineNotice.test.ts` (shows `offline.notice` only when offline)
- [x] T034 [US5] Implement `src/composables/useOnlineStatus.ts` and `src/components/ui/OfflineNotice.vue`, mount `<UiOfflineNotice />` in `src/layouts/sheet.vue`
- [x] T035 [P] [US5] Generate the offline page inside the worker instead of a Nuxt page: `service-worker/offline.ts` (`renderOfflineHtml`, built from the `offline.*` keys of `i18n/locales/es.json`, escaped, self-contained, no-index, retry button) with `service-worker/__tests__/offline.test.ts`; wired in `service-worker/sw.ts`. Changed from `src/pages/offline.vue` after a browser check showed that serving the app's own HTML under another URL fails to hydrate (research D7)
- [x] T036 [US5] Exempt the manifest from rate limiting and the robots tag: add `webmanifest` to `ASSET_EXTENSION` in `server/utils/bot-protection.ts` (`.js` and `.png` already cover `/sw.js` and `/icons/**`); tests in `tests/unit/server-bot-protection.test.ts` and `tests/unit/server-robots-tag.test.ts` (the three paths are exempt, `/offline` is not and stays no-index). Nitro already serves `/sw.js` with `Cache-Control: public, max-age=0, must-revalidate` (checked on the production build), so no extra route rule is needed
- [ ] T037 [US5] Write `tests/e2e/pwa-offline.spec.ts` (Playwright, production preview over HTTPS): visit `/` and `/schedule`, go offline, both open with the offline notice; an unvisited page shows `/offline`; a signed-in-only page and a request carrying a token are never served offline and show the `offline.noData` message (Written and wired as `npm run test:e2e:pwa`; not run yet: the Playwright browsers are not installed on this machine. The same flow was verified by hand in Chrome against a production preview with the server stopped.)

---

## Phase 8: Polish & cross-cutting

- [x] T038 [P] Add `docs/guides/PWA_INSTALL.md` (manifest, icons, worker rules, cache names, messages, how to test, the "SSR HTML must stay credential-free" invariant) and link it from `AGENTS.md` Frontend section and the docs index
- [x] T039 [P] Add entries to root `CHANGELOG.md` and `packages/frontend/CHANGELOG.md` for the installable app, banner/hint and offline support
- [x] T040 Run `npm run lint:all` and `npm run test:all`; fix findings; confirm the new files reach 80%+ coverage
- [ ] T041 Run the quickstart on a real Android phone (Chrome) and an iPhone (Safari), plus the Lighthouse installability and CLS checks (SC-005, SC-007); record the outcome in `specs/038-generate-webapk/quickstart.md`
- [ ] T042 Validate the DEV deployment (Fly, `develop`) installs and works offline before promoting; keep the public-statistics flag check from quickstart section 5, step 3; run Lighthouse on the DEV home page with the banner visible and attach the CLS (SC-005) and installability (SC-007) results, and check no banner or content shifts (SC-008)

---

## Dependencies & Execution Order

- Setup (T001 → T002; T003 and T004 parallel) → Foundational → stories.
- Foundational: T005 → T006; T007 → T008; T009, T011 parallel; T010 needs T003; T012 → T013 needs T006 and T008.
- US1 (T014 → T015 → T016 → T017) needs Foundational: this is the MVP.
- US2 and US4 extend US1's composable and component (same files, so run after US1, not in parallel with each other's file edits).
- US3 needs T016 (shares `InstallBanner.vue`).
- US5 is independent of US1-US4 (service worker, settings composable, layout) and can run in parallel once T002 is done; T032 touches `usePublicSettings.ts`, T034 touches `sheet.vue`.
- Polish after the stories you ship; T038 and T039 can start anytime.

## Parallel Examples

```text
After T002: T003 | T005 | T007 | T009 | T011   (different files)
US5 tests together: T025 | T027 | T029 | T031 | T033
US5 impl together:  T026→T028 | T030→T032 | T034 | T035
```

## Implementation Strategy

- **MVP**: Setup + Foundational + US1 + US2 + US4 (all P1): installable app, banner, 15-day cooldown, never shown to installed users. Ship-ready on its own.
- **Increment 2**: US3 (iOS/Firefox hint).
- **Increment 3**: US5 (offline), largest piece and independent; can be built in parallel with Increment 2 by a second person.
- T002 is the gate: do not build the worker rules (T026-T028) until the spike proves the module output works in a browser.
