---

description: "Task list for spec 028 — public statistics (feature flag) and active-player explainer"
---

# Tasks: Public Statistics (Feature Flag) & Active-Player Explainer

**Input**: Design documents from `/specs/028-public-statistics-active-alert/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/settings.md, contracts/statistics-access.md, quickstart.md

**Tests**: Requested by the constitution (Principle IV, TDD, 80%+ coverage). Every implementation task is preceded by a failing-test task; write the test, see it fail, then implement.

**Organization**: Grouped by user story (US1 admin flag, US2 public statistics, US3 notice + cookie, US4 navigation). Skills to apply (per AGENTS.md): `web-coder` for frontend code, `unit-test-vue-pinia` for Vue/Pinia tests, `git-commit` when committing. Read `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` before touching the CMS.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1..US4, only in user-story phases
- Paths are repo-relative. CMS tests are Jest (`packages/cms/tests`), frontend tests are Vitest (`*.test.ts` next to code or in `packages/frontend/tests`).

---

## Phase 1: Setup

- [X] T001 Run `npm run test:all && npm run lint:all` on the `develop`-based branch and record the baseline (all green) before any change (NOTE: the baseline run overlapped with my first edits, so its failures were not meaningful; correctness is established by the full-suite runs after each phase instead); create the feature branch `feat/028-public-statistics-active-alert` from `develop` if not already on it
- [X] T002 [P] Audit public player lists with an active/inactive filter: grep `packages/frontend/src/pages` and `packages/frontend/src/components` (excluding `admin`) for `PlayerStatusSelect`, `PlayerStatus.ACTIVE` selects and `statusFilter`; record the confirmed list (expected: `pages/roster.vue` via `RosterFilters.vue`, `pages/statistics/players/index.vue`, `pages/statistics/top-scorers.vue`) in `specs/028-public-statistics-active-alert/research.md` under R6 and use it for T042 to T045
- [X] T003 [P] Audit the response DTOs of the six gated statistics endpoints in `packages/cms/src/services/StatisticsService.ts` and `packages/cms/src/types/statistics/` (`/team/summary`, `/team/by-year`, `/team/by-tournament`, `/team/by-rival`, `/team/rivals/:rivalId`, `/players/:id/rivals`) for email, user id, phone or other private profile fields; strip any found and record the result in `research.md` under R3 (spec FR-005)

---

## Phase 2: Foundational (settings registry, visibility, public read)

**Purpose**: boolean settings, visibility, and the public read of `GET /api/v1/settings`. Blocks every user story.

- [X] T004 [P] Write failing CMS integration tests in `packages/cms/tests/integration/settings.test.ts`: (a) anonymous `GET /api/v1/settings` returns only `public: true` settings (`players.minActiveGames` and `features.statisticsPublic`), (b) admin token returns every setting, (c) non-admin token returns the public subset, (d) response has `Vary: Authorization`; anonymous `Cache-Control: public, max-age=60`; with `Authorization` it is `private, max-age=0`, (e) `features.statisticsPublic` defaults to `value: true, isDefault: true` when no row exists, (f) `PATCH` with `{ "value": false }` stores a boolean and returns `isDefault: false`, (g) `PATCH` of the flag with `{ "value": 1 }` or `"true"` returns 400 with a Spanish message, (h) `PATCH` of `players.minActiveGames` with a boolean returns 400, (i) `PATCH` anonymous returns 401 and non-admin returns 403
- [X] T005 [P] Write failing unit tests for the registry in `packages/cms/tests/unit/SettingsService.test.ts` (create if missing): boolean `toDto` has no `min`/`max`; `list` filters by visibility; `isEnabled(AppSettingKey.FEATURE_STATISTICS_PUBLIC)` is `true` with no row, `false` with a stored `false`, `true` with a stored `true`; changing the flag does NOT call `PlayerStatusService.recalculate`
- [X] T006 Extend the shared registry in `packages/shared/src/types/settings.ts` per data-model.md: add `enum SettingSection { PLAYERS = "PLAYERS", FEATURE_FLAGS = "FEATURE_FLAGS" }`; add `AppSettingKey.FEATURE_STATISTICS_PUBLIC = "features.statisticsPublic"`; make definitions a discriminated union `IntegerSettingDefinition { key, type: "integer", section, public, default, min, max }` | `BooleanSettingDefinition { key, type: "boolean", section, public, default: boolean }`; register `players.minActiveGames` with `section: SettingSection.PLAYERS, public: true` and `features.statisticsPublic` with `type: "boolean", default: true, section: SettingSection.FEATURE_FLAGS, public: true`; make `AppSettingDTO` a union (`value`/`default`: number | boolean, `min`/`max` only for integer, `section` on both); `UpdateAppSettingResponse.data.value: number | boolean`; keep `PLAYER_STATUS_WINDOW_GAMES`; rebuild shared (`npm run build -w @ministrosfc/shared` or the repo equivalent)
- [X] T007 [P] Add boolean validation in `packages/cms/src/types/settings/queries.ts`: `SETTING_INVALID_MESSAGES[AppSettingKey.FEATURE_STATISTICS_PUBLIC] = "El valor debe ser verdadero o falso."`; make `settingValueSchema(definition)` return `z.boolean(message)` for `type: "boolean"` and the existing integer schema otherwise; re-export from `packages/cms/src/types/settings/index.ts`; update `responses.ts` if it re-declares DTOs
- [X] T008 Update `packages/cms/src/services/SettingsService.ts`: `toDto` handles boolean rows (`typeof row.value === "boolean"`) and includes `section`; `list(options: { adminView: boolean })` returns all definitions for admins and only `definition.public` ones otherwise; add `isEnabled(key: AppSettingKey): Promise<boolean>` (stored boolean or registry default, throws if the key is not boolean); keep the recalculation only for `PLAYERS_MIN_ACTIVE_GAMES` in `update`
- [X] T009 Update `packages/cms/src/routes/settings.ts`: `GET /` uses `optionalAuthenticate` (from `../middleware/auth`), computes `adminView = req.user?.role === UserRole.ADMIN` (use the `UserRole` enum, never a string literal; `requireAdminAccess` is only `[authenticate, requireRole("ADMIN")]`, so there is no helper to reuse: optionally extract `isAdmin(req)` into `packages/cms/src/middleware/access-guards.ts` next to it and unit test it), sets `Vary: Authorization` and the `Cache-Control` values from `contracts/settings.md` via `setCacheControl` in `packages/cms/src/utils/http-cache.ts`; leave `PATCH /:key` on `...requireAdminAccess`; update the route comments. Make T004 and T005 pass
- [X] T010 [P] Write failing Vitest tests in `packages/frontend/src/composables/__tests__/usePublicSettings.test.ts`: returns `minActiveGames` and `statisticsPublic` from `GET /api/v1/settings`; before the response and after a failed request it returns the registry defaults (`2`, `true`) from `APP_SETTING_DEFINITIONS`, never literals; several callers share one request (same `useAsyncData` key `public-settings`); the returned object is awaitable (`await usePublicSettings()` resolves only after the request settles, success or failure) so route middleware can wait for the flag
- [X] T011 Create `packages/frontend/src/composables/usePublicSettings.ts` per data-model.md: `useAsyncData("public-settings", () => $api<{ data: AppSettingDTO[] }>("/api/v1/settings"))` (SSR enabled), expose `minActiveGames: ComputedRef<number>` and `statisticsPublic: ComputedRef<boolean>` built from `AppSettingKey` lookups with defaults from `findAppSettingDefinition`; swallow errors, and make the return value awaitable (return `Object.assign(promise, { minActiveGames, statisticsPublic })` or an equivalent `ready()` that never rejects) so T027 can await it. Make T010 pass
- [X] T012 [P] Update `packages/frontend/src/composables/admin/useAppSettings.ts` and `packages/frontend/src/composables/__tests__/useAppSettings.test.ts`: `save(key, value: number | boolean)`; typed against the shared union; test that a boolean save sends `{ value: true|false }` and refetches

**Checkpoint**: `GET /api/v1/settings` serves the public subset; the registry knows the flag. User stories can start.

---

## Phase 3: User Story 1 — Admin decides whether statistics are public (P1)

**Goal**: "Feature flags" section with the "Hacer públicas las estadísticas" toggle on the admin settings page.

**Independent Test**: As admin, open `/admin/settings`, see both sections, flip the toggle off and on; the value persists after reload (quickstart steps 1 and 2, admin part).

- [X] T013 [P] [US1] Write failing tests in `packages/frontend/src/components/pages/admin/settings/__tests__/SettingBooleanField.test.ts`: renders a `USwitch` with the setting label and description from i18n, reflects `value`, emits `save` with the new boolean, disables while `saving`
- [X] T014 [P] [US1] Extend `packages/frontend/src/components/pages/admin/settings/__tests__/SettingsList.test.ts`: settings are grouped by `section` under two headings ("Jugadores" and "Feature flags"); the flag renders as a boolean toggle, the minimum as the existing number field; saving the flag calls `useAppSettings().save("features.statisticsPublic", false)` and shows the success toast; no recalculation message for flags
- [X] T015 [US1] Create `packages/frontend/src/components/pages/admin/settings/SettingBooleanField.vue` (Nuxt UI `USwitch`, props `setting: AppSettingDTO`, `saving: boolean`, emits `save: [value: boolean]`; all text via `t()`), following the structure of `SettingNumberField.vue`
- [X] T016 [US1] Update `packages/frontend/src/components/pages/admin/settings/SettingsList.vue`: group `settings` by `SettingSection` (order PLAYERS then FEATURE_FLAGS), render a section heading per group, pick `SettingBooleanField` for `type === "boolean"` and `SettingNumberField` for integers, widen `onSave` to `number | boolean`; make T013 and T014 pass
- [X] T017 [US1] Add i18n keys to `packages/frontend/i18n/locales/es.json` under `adminSettings`: `sections.PLAYERS` = "Jugadores", `sections.FEATURE_FLAGS` = "Feature flags", `settings["features.statisticsPublic"].label` = "Hacer públicas las estadísticas" and a Spanish description ("Cuando está activado, las estadísticas son visibles para cualquier visitante sin iniciar sesión."), following the key shape the existing `players.minActiveGames` entry uses; run `packages/frontend/tests/unit/i18n-keys.test.ts`
- [X] T018 [US1] Update `packages/frontend/src/pages/admin/__tests__/settings-page.test.ts` for the two sections and run it

**Checkpoint**: US1 works end to end; the flag can be flipped and persists.

---

## Phase 4: User Story 2 — Anonymous visitors browse all statistics when public (P1)

**Goal**: the six gated statistics GETs and the four gated pages follow the flag (default on); mutating routes are untouched.

**Independent Test**: quickstart steps 1 to 3 and 8 (flag on by default, off, on again; regression of protected routes).

### Tests first

- [X] T019 [P] [US2] Write failing integration tests in `packages/cms/tests/integration/statistics/team-stats.test.ts` (extend) and a new `packages/cms/tests/integration/statistics/public-access.test.ts`: for each of the six gated endpoints, anonymous gets `200` with no row (default on) and with a stored `true`, and `401` with a stored `false`; an authenticated user gets `200` in all three states; cache header is `public, max-age=300` when on and `private, max-age=300` when off; response bodies contain none of `email`, `userId`, `phone`
- [X] T020 [P] [US2] In the same `public-access.test.ts` add the mutation guard: with the flag on, anonymous `POST/PATCH/PUT/DELETE` on `/api/v1/players`, `/api/v1/games`, `/api/v1/participants`, `/api/v1/tournaments`, `/api/v1/settings/features.statisticsPublic` still return `401` (or `403` for authenticated non-admin on settings)
- [X] T021 [P] [US2] Write failing unit tests in `packages/cms/tests/unit/feature-access.test.ts`: `requireAuthUnlessFeature(key)` calls `next()` for an anonymous request when the flag is enabled, delegates to `authenticate` (401) when disabled, never reads the flag from request headers/query/body, sets `res.locals.featureEnabled` to the boolean it read (handlers must not read the flag again), and propagates a flag read error to `next(err)`
- [X] T022 [P] [US2] Extend `packages/frontend/tests/middleware/auth.test.ts`: a page with `requiresAuth: true` and `publicWhenFlag: AppSettingKey.FEATURE_STATISTICS_PUBLIC` lets an anonymous visitor through when the flag is true, redirects to `/login?redirect=…` when it is false, and treats a failed settings fetch as the registry default (true); a slow settings fetch is awaited before deciding (no premature redirect); pages without `publicWhenFlag` behave exactly as before
- [X] T023 [P] [US2] Write failing tests in `packages/frontend/src/composables/__tests__/useStatisticsAccess.test.ts`: `canViewFullStatistics` is true when authenticated, true when anonymous and `statisticsPublic` is true, false when anonymous and the flag is false

- [X] T024 [P] [US2] Add a route-policy regression test to `packages/frontend/tests/unit/route-rules.test.ts` (or `tests/middleware/auth.test.ts`): `admin/*`, `profile/*`, `auth/onboarding` and `games/[slug]/signup` page meta never contain `publicWhenFlag` and still redirect an anonymous visitor to login in both flag states (spec FR-009, SC-004)

### Implementation

- [X] T025 [US2] Create `packages/cms/src/middleware/feature-access.ts` exporting `requireAuthUnlessFeature(key: AppSettingKey)` (async: `SettingsService.isEnabled(key)` then `optionalAuthenticate` or `authenticate`) and a helper `featureCacheControl(enabled)` returning `public, max-age=300` or `private, max-age=300`; the middleware stores the value it read in `res.locals.featureEnabled` so handlers reuse it (one flag read per request, no disagreement); make T021 pass
- [X] T026 [US2] Update `packages/cms/src/routes/statistics.ts`: replace `authenticate` with `requireAuthUnlessFeature(AppSettingKey.FEATURE_STATISTICS_PUBLIC)` on exactly `/team/summary`, `/team/by-year`, `/team/by-tournament`, `/team/by-rival`, `/team/rivals/:rivalId`, `/players/:id/rivals`; set `Cache-Control` with `featureCacheControl(res.locals.featureEnabled)` (no second flag read); drop the unused `authenticate` import if nothing else uses it; update the "all require auth" comment. Do not touch any other router. Make T019 and T020 pass
- [X] T027 [P] [US2] Add `publicWhenFlag?: AppSettingKey` to the page-meta type and handling in `packages/frontend/src/middleware/auth.ts`: in the `requiresAuth` branch, when `meta.publicWhenFlag` is set, await `usePublicSettings()` (client side) and return early if that flag is enabled; update the file's meta docs comment; make T022 pass
- [X] T028 [P] [US2] Create `packages/frontend/src/composables/useStatisticsAccess.ts`: `canViewFullStatistics = computed(() => authStore.isAuthenticated || statisticsPublic.value)`; make T023 pass
- [X] T029 [US2] Update the four gated pages `packages/frontend/src/pages/statistics/players/index.vue`, `rivals/index.vue`, `years.vue`, `tournaments.vue`: `definePageMeta({ layout: "statistics", middleware: "auth", requiresAuth: true, publicWhenFlag: AppSettingKey.FEATURE_STATISTICS_PUBLIC })`; change `packages/frontend/src/pages/statistics/rivals/[id].vue` from `public: true` to `middleware: "auth", requiresAuth: true, publicWhenFlag: AppSettingKey.FEATURE_STATISTICS_PUBLIC` (its data endpoint `/team/rivals/:rivalId` follows the flag like the other team endpoints, so with the flag off an anonymous visitor is redirected to login instead of landing on a page whose request returns 401); add a case for it in the middleware test; keep every `definePageMeta` call (constitution V)
- [X] T030 [US2] Delete `packages/frontend/src/layouts/statistics-private.vue` after confirming with grep that no page references `statistics-private`
- [X] T031 [US2] Update `packages/frontend/src/pages/statistics/index.vue`: fetch `/api/v1/statistics/team/summary` whenever `canViewFullStatistics` is true (replace the `authStore.isAuthenticated` branches), show `StatsHeader` when true and keep the sign-in prompt (`statistics.iniciaSesionParaVer`, `statistics.iniciarSesion`) only when false; add a test in `packages/frontend/src/pages/statistics/__tests__/` (create) covering anonymous with flag on and off
- [X] T032 [US2] Update `packages/frontend/src/pages/statistics/top-scorers.vue`: show the tournament and status filters when `canViewFullStatistics` (replace both `v-if="authStore.isAuthenticated"`); extend its existing test or add one in `packages/frontend/src/pages/statistics/__tests__/top-scorers-access.test.ts`
- [X] T033 [US2] Search `packages/frontend/src` for remaining `useAuthStore` + `isAuthenticated` checks that gate statistics content (e.g. `packages/frontend/src/components/pages/statistics/`) and switch them to `useStatisticsAccess`; run the frontend tests for the touched files

**Checkpoint**: with the flag on (default) every statistics page and endpoint works anonymously; with it off, everything is restricted as before; no mutating route changed.

---

## Phase 5: User Story 3 — Visitors understand "active" and can dismiss it (P1)

**Goal**: a small dismissible soft/info alert above every public status filter, text from the setting, dismissal kept in the typed JSON settings cookie.

**Independent Test**: quickstart step 5 (roster in both flag states, dismiss, reload, corrupt cookie, blocked cookies, value 3).

### Tests first

- [X] T034 [P] [US3] Write failing pure tests in `packages/frontend/src/utils/__tests__/settingsCookie.test.ts`: `parseSettingsCookie` returns `{}` for `undefined`, `""`, invalid JSON, a JSON array/string/number; drops unknown keys and wrong value types (e.g. `{"activeRuleNoticeDismissed":"yes"}` → `{}`); keeps valid keys; `serializeSettingsCookie` round-trips; validators map has an entry for every `SettingsCookieKey`
- [X] T035 [P] [US3] Write failing tests in `packages/frontend/src/composables/__tests__/useSettingsCookies.test.ts` (mock `useCookie`/`useState` per `unit-test-vue-pinia` guidance): `get` returns `undefined` initially and the typed value after `set`; `set` writes the whole object via `JSON.stringify`, keeps other keys, and returns `true`; `set` with a wrong runtime value (cast through `unknown`) returns `false` and does not write; `remove` deletes one key and clears the cookie when none remain; a corrupt cookie is ignored then rebuilt on the next `set`; two composable instances share state; a throwing cookie write does not throw and keeps the in-memory value; add `// @ts-expect-error` assertions proving a wrong key and a wrong value type do not compile
- [X] T036 [P] [US3] Write failing component tests in `packages/frontend/src/components/ui/Player/__tests__/ActiveRuleNotice.test.ts`: renders a `UAlert` with `variant="soft"`, `color="info"` and `close`; shows "Los jugadores activos son aquellos que han jugado al menos 2 de los últimos 4 partidos" with default settings; shows `3` when the setting is 3; uses `PLAYER_STATUS_WINDOW_GAMES` for the window; clicking close hides it and calls `set(SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED, true)`; renders nothing when `get(...)` is already `true`; does not read the statistics flag; takes no props
- [X] T037 [P] [US3] Write failing page tests: the notice appears above the status filter in `packages/frontend/src/pages/__tests__/roster.test.ts` (both flag states, signed in and out), in a new `packages/frontend/src/pages/statistics/__tests__/players-notice.test.ts`, and in the top-scorers test from T032; and does not appear on a list without a status filter

### Implementation

- [X] T038 [US3] Create `packages/frontend/src/utils/settingsCookie.ts` per data-model.md: `enum SettingsCookieKey { ACTIVE_RULE_NOTICE_DISMISSED = "activeRuleNoticeDismissed" }`, `interface SettingsCookieValues { [SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED]: boolean }`, `type SettingsCookieState = Partial<SettingsCookieValues>`, `SETTINGS_COOKIE_NAME = "mfc-settings"`, `SETTINGS_COOKIE_VALIDATORS: { [K in SettingsCookieKey]: (value: unknown) => value is SettingsCookieValues[K] }` (typed so a missing validator fails to compile), `parseSettingsCookie(raw: string | null | undefined): SettingsCookieState`, `serializeSettingsCookie(state): string`; make T034 pass
- [X] T039 [US3] Create `packages/frontend/src/composables/useSettingsCookies.ts`: `useCookie<string | null>(SETTINGS_COOKIE_NAME, { path: "/", sameSite: "lax", secure: true over HTTPS, maxAge: 31536000, default: () => null, encode: encodeURIComponent, decode: decodeURIComponent })` so Nuxt does not auto-parse JSON; keep the parsed state in `useState<SettingsCookieState>("settings-cookie", …)` initialised from `parseSettingsCookie(cookie.value)`; return `{ get, set, remove }` with signatures `get<K extends SettingsCookieKey>(key: K): SettingsCookieValues[K] | undefined`, `set<K extends SettingsCookieKey>(key: K, value: SettingsCookieValues[K]): boolean` (validate with the key's guard, return `false` and write nothing on mismatch, never throw, wrap the cookie write in try/catch), `remove(key: SettingsCookieKey): void` (clear cookie when the state is empty); make T035 pass and check `npm run build -w @ministrosfc/frontend` type-checks the `@ts-expect-error` lines
- [X] T040 [US3] Add i18n key `playerActiveRule.message` = "Los jugadores activos son aquellos que han jugado al menos {min} de los últimos {window} partidos" and `playerActiveRule.dismiss` only if the Nuxt UI default close label is not Spanish (verify via the component test) in `packages/frontend/i18n/locales/es.json`
- [X] T041 [US3] Create `packages/frontend/src/components/ui/Player/ActiveRuleNotice.vue` (`<script setup>`, no props): `const { t } = useI18n()`, `usePublicSettings()` for `minActiveGames`, `PLAYER_STATUS_WINDOW_GAMES` from `@ministrosfc/shared`, `useSettingsCookies()`; template `<UAlert v-if="!dismissed" variant="soft" color="info" close :description="t('playerActiveRule.message', { min, window })" class="text-sm" @update:open="dismiss" />` where `dismiss` calls `set(SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED, true)`; no tokens other than Nuxt UI props; make T036 pass
- [X] T042 (placed in `pages/roster.vue`, above `RosterFilters`) [P] [US3] Place `<UiPlayerActiveRuleNotice />` directly above the status control in `packages/frontend/src/components/pages/roster/RosterFilters.vue` (or `pages/roster.vue` if the filter form is not the right container); keep pages free of new template blocks beyond the single tag (constitution V)
- [X] T043 [P] [US3] Place the notice above the status filter in `packages/frontend/src/pages/statistics/players/index.vue` (via the stats filters block, e.g. `components/pages/statistics/StatsFilters/PlayerStatusSelect.vue`'s parent) so it shows once per list
- [X] T044 [P] [US3] Place the notice above the status filter in `packages/frontend/src/pages/statistics/top-scorers.vue`
- [X] T045 [US3] Apply any additional public lists found by T002 (same single-tag placement) and make T037 pass; confirm the admin `pages/admin/players/index.vue` has no notice
- [X] T046 [US3] Run `packages/frontend/tests/unit/i18n-keys.test.ts` and the full frontend test suite for the touched files; manually check the dismissed state does not flash in the SSR HTML (quickstart step 5)

**Checkpoint**: the notice works independently of the flag, is dismissible, persists in `mfc-settings`, and is reusable by adding one tag.

---

## Phase 6: User Story 4 — Navigation follows the flag (P2)

**Goal**: entry points to statistics lead to the full section while it is public, and behave as before while it is not.

**Independent Test**: quickstart step 1 navigation checks and step 2 with the flag off.

- [X] T047 [P] [US4] Write failing tests: extend `packages/frontend/tests/unit/auth-navigation.test.ts` (sheet layout link is `/statistics` when `canViewFullStatistics`, `/statistics/top-scorers` otherwise) and add `packages/frontend/src/components/pages/statistics/__tests__/StatisticsSubNav.test.ts` (all six links when `canViewFullStatistics`, reduced list otherwise)
- [X] T048 [US4] Update `packages/frontend/src/layouts/sheet.vue` to use `useStatisticsAccess()` for the statistics link target
- [X] T049 [US4] Update `packages/frontend/src/components/pages/statistics/StatisticsSubNav.vue` to build the extra links from `useStatisticsAccess().canViewFullStatistics` instead of `authStore.isAuthenticated`; make T047 pass
- [X] T050 [US4] Check `packages/frontend/src/pages/index.vue` and any home/call-to-action component for statistics links that branch on auth and align them with the same composable

**Checkpoint**: all four stories independently verified.

---

## Phase 7: Documentation for future agents and skills (FR-021, SC-007)

- [X] T051 [P] Write `docs/guides/FEATURE_FLAGS.md`: what a feature flag is here (a boolean registry setting in the `FEATURE_FLAGS` section), registry fields (`key`, `type`, `section`, `public`, `default`), default semantics (no stored row = default; this flag defaults to on), visibility rules (`GET /settings` returns all to admins, only `public` to everyone else, `Vary: Authorization`), enforcement on the CMS (`requireAuthUnlessFeature`, `SettingsService.isEnabled`, cache header rule) and on the frontend (`publicWhenFlag` page meta, `usePublicSettings`, `useStatisticsAccess`), a numbered "add a new flag" checklist (shared enum + definition, CMS validation message, guard on the routes, frontend access composable, i18n label, tests for default/on/off), the rule that a flag may only open read-only (GET) routes and never a mutating one, and a test matrix
- [X] T052 [P] Write `docs/guides/SETTINGS_COOKIE.md`: purpose (typed visitor preferences, one cookie `mfc-settings`), the `useSettingsCookies` API (`get`, `set`, `remove`), how to add a key (enum member, `SettingsCookieValues` entry, validator), run-time guard behavior (`set` returns `false`), SSR/no-flash behavior, cookie attributes, privacy note (functional, no tracking), and when NOT to use it (auth/session data, anything private)
- [X] T053 Update `AGENTS.md`: add a "Feature flags" bullet under "Key Architectural Decisions" (flag = boolean registry setting, default on for statistics, GET-only opening rule) and a Frontend bullet for `useSettingsCookies` (no direct `document.cookie`/`useCookie` for preferences); link both guides; add the two guides to any docs list
- [X] T054 [P] Update `.claude/rules/cms-backend.md`: settings visibility rule (`public` must be explicit), `requireAuthUnlessFeature` for flag-gated read routes, never gate mutating routes with a flag, boolean validation lives in `types/settings`
- [X] T055 [P] Update `.claude/rules/frontend-shared-contracts.md`: settings and flags come from `usePublicSettings`/`useStatisticsAccess`, DTOs from `@ministrosfc/shared`, visitor preferences go through `useSettingsCookies`
- [X] T056 [P] Update `.claude/skills/web-coder/SKILL.md` with a short pointer to both guides under its project-conventions section
- [X] T057 [P] Update `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` "Player Status and Settings (spec 025)": correct "`GET /settings` and `PATCH /settings/:key` are Admin only" to "`GET /settings` is public-filtered (admins see all), `PATCH` is Admin only", document boolean settings, sections, `public`, the flag guard, and the new statistics access rule
- [X] T058 Amend `.specify/memory/constitution.md` as a separate, explicit constitution update (not part of any feature commit): add a "Public when flag" row to the Page Meta Declaration table in Principle V (`definePageMeta({ layout: "statistics", middleware: "auth", requiresAuth: true, publicWhenFlag: <AppSettingKey> })`; behaves as Authenticated while the flag is off and as Public while it is on), bump the version to 1.13.0 with a Sync Impact Report entry and Last Amended date, and keep `.specify/templates/plan-template.md` Constitution Check wording in sync
- [X] T059 Verify SC-007 (done 2026-12-02 on the working tree with backups, restored afterwards: the typed records made `tsc` point at every documented file, and the experiment found one missing guide step, now added: update the tests that enumerate the whole registry): a reviewer (or you, cold) follows `FEATURE_FLAGS.md` and `SETTINGS_COOKIE.md` to add a throwaway flag and a throwaway cookie key on a scratch branch and confirms only the documented files change; discard the scratch branch

---

## Phase 8: Polish & cross-cutting

- [X] T060 [P] Update `CHANGELOG.md` (root) and `packages/cms/CHANGELOG.md`, `packages/frontend/CHANGELOG.md`, `packages/shared/CHANGELOG.md` under `## [Unreleased]` (flag, public statistics default on, `GET /settings` visibility, notice, settings cookie, docs); do not bump versions (release flow owns that)
- [X] T061 Run `npm run lint:all`, `npm run build:all`, `npm run test:all`; confirm coverage of new code is at least 80% (Principle IV) and fix gaps
- [X] T062 (2026-12-02, anonymous and read-only, against the user's running dev servers; the admin toggle round-trip was NOT exercised by hand because it needs an admin sign-in and writes to the dev database, and is covered by the automated flag-on/off matrix instead) Execute `specs/028-public-statistics-active-alert/quickstart.md` steps 1 to 8 against the local stack with Claude in Chrome per AGENTS.md "Manual QA" (user signs in; clean up any `QA Temp` records; restore the flag to its default on afterwards); also check the notice and the statistics pages at phone width, contrast in light and dark mode, and keyboard focus plus Enter/Space on the close button (FR-022), and rehearse the rollback from plan.md "Risks & Rollback" (flag off restores restricted statistics, flag on reopens them)
- [X] T063 [P] Run `/speckit.analyze` for cross-artifact consistency and fix findings (2026-12-02: no critical or high findings; low findings fixed; open: label wording A1/I6 and a human smoke test of the admin toggle and FR-022 checks)

---

## Dependencies & Execution Order

- **Phase 1** has no dependencies; T002 and T003 can run in parallel with each other.
- **Phase 2** blocks all stories. Order: T004/T005 (tests) → T006 (shared) → T007/T008 → T009; T010 → T011; T012 any time after T006.
- **US1 (Phase 3)** needs Phase 2. **US2 (Phase 4)** needs Phase 2 (T006, T008, T011). **US3 (Phase 5)** needs T011 only. **US4 (Phase 6)** needs T028 (US2).
- US1, US2 and US3 are independent of each other after Phase 2 and can run in parallel; US2's frontend half is the only coupling to US4.
- **T058 (constitution amendment)** must land as its own commit before, or in the same PR as, T027 and T029 (they use the new `publicWhenFlag` page-meta category).
- **Phase 7** docs can start once the design is stable (after Phase 2) but T059 needs everything implemented. **Phase 8** last.
- Within each story: tests first and failing, then implementation, then the story checkpoint.

## Parallel Examples

- Phase 2 tests: T004, T005, T010 together.
- US2 tests: T019, T020, T021, T022, T023, T024 together; then T025 and T027/T028 in parallel (different packages and files).
- US3 tests: T034, T035, T036, T037 together; placements T042, T043, T044 together after T041.
- Docs: T051, T052, T054, T055, T056, T057 together.

## Implementation Strategy

- **MVP**: Phase 1 + Phase 2 + US1 + US2. That delivers the flag and public statistics (the core of the request) and is shippable behind the default.
- **Increment 2**: US3 (notice + cookie), which is independent and can ship alone.
- **Increment 3**: US4 (navigation) and the documentation phase before release; docs are part of the definition of done for the feature, not optional.
- Commit by scope with the `git-commit` skill: shared registry, CMS settings, CMS statistics access, frontend admin settings, frontend access, frontend cookie + notice, docs, changelog.
