---

description: "Task list for spec 037: keep player data out of search engines, share button, page loading bar"
---

# Tasks: Keep Player Data Out of Search Engines, Share Button and Page Loading Indicator

**Input**: Design documents from `/specs/037-skip-players-from-seo/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: INCLUDED. The constitution requires TDD (Principle IV): write each test first, watch it fail, then implement. Target 80%+ coverage on new code.

**Organization**: Grouped by user story. All paths are under `packages/frontend/` unless noted. Run tests with `npx vitest run <file>` from `packages/frontend`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 (P1), US2 (P2), US4 (P2), US3 (P3). Story numbers follow `spec.md`; phases follow priority order.
- Frontend rules apply: user-visible text through `t()` with keys in `i18n/locales/es.json`; sheet tokens only (no hex or Tailwind palette classes); no `router.push({ query })` outside `useQueryParams`; follow `.claude/skills/web-coder/SKILL.md` and `.claude/skills/unit-test-vue-pinia/SKILL.md`.

---

## Phase 1: Setup

- [x] T001 Run the existing frontend suite and lint from `packages/frontend` (`npm run test`, `npm run lint`) and note any pre-existing failures so they are not blamed on this feature

---

## Phase 2: Foundational (blocks US1 and US2)

- [x] T002 Create `seo-rules.ts` (package root, next to `route-rules.ts`) exporting `ROBOTS_NOINDEX = "noindex, nofollow, noarchive, nosnippet"`, `INDEXABLE_PATHS = ["/schedule", "/tournaments"] as const` (exact paths, no wildcards, each starting with `/`) and `isIndexable(pathname: string): boolean` that is true only for an exact allowlisted path (ignore one trailing slash and the query string); everything else, including unknown paths, returns false. Add a header comment explaining default-closed and why `/` and `/tournaments/{id}` are not listed (they render player names)

**Checkpoint**: shared indexing rule exists; US1 and US2 can proceed.

---

## Phase 3: User Story 1 - Player names never appear in search results (Priority: P1) MVP

**Goal**: every page that shows player data answers with a do-not-index signal in its first response; pages without player data stay indexable.

**Independent Test**: `contracts/robots-and-indexing.md` table via quickstart section 1 (curl the header on each page type, including a repeated request that hits the SWR cache).

### Tests (write first, must fail)

- [x] T003 [P] [US1] Create `tests/unit/seo-rules.test.ts`: `isIndexable` is true for `/schedule`, `/schedule/`, `/tournaments`, `/schedule?year=2025`; false for `/`, `/roster`, `/players/abc`, `/statistics`, `/statistics/top-scorers`, `/games/some-slug`, `/tournaments/1`, `/admin/players`, `/profile`, `/login` and a made-up `/new-page`
- [x] T004 [P] [US1] Create `tests/unit/server-robots-tag.test.ts` for a pure helper `robotsTagFor(pathname, appEnv)` (returns `ROBOTS_NOINDEX` or `undefined`): production + protected path returns the value; production + `/schedule` returns undefined; any non-production env returns the value for every non-asset path; asset paths (`/_nuxt/x.js`, `/favicon.jpeg`, `/robots.txt`) return undefined in every env
- [x] T005 [P] [US1] Extend `tests/unit/server-robots.test.ts`: the production `robots.txt` never contains `Disallow` for `/`, `/roster`, `/players`, `/statistics`, `/games`, `/tournaments` or `/schedule` (so crawlers can read the noindex), still lists the private paths (`/admin`, `/profile`, `/login`, `/register`, `/auth`, `/games/*/signup`), and non-production is still `Disallow: /`
- [x] T006 [P] [US1] Create `src/composables/__tests__/useRobotsMeta.test.ts`: for a protected route the composable sets `robots` to `ROBOTS_NOINDEX`; for `/schedule` it sets none or `index, follow`; the value is reactive to route changes
- [x] T007 [P] [US1] Create `tests/unit/no-sitemap.test.ts`: no file matching `server/routes/sitemap*` or `server/api/sitemap*` exists and `nuxt.config.ts` modules do not include a sitemap module (FR-007)

### Implementation

- [x] T008 [US1] Create `server/utils/robots-tag.ts` with `robotsTagFor(pathname, appEnv)` per T004, reusing `isExemptPath` from `server/utils/bot-protection.ts` and `isIndexable` / `ROBOTS_NOINDEX` from `seo-rules.ts` (import with a relative path `../../seo-rules`)
- [x] T009 [US1] Update `server/middleware/bot-protection.ts`: replace the non-production-only `X-Robots-Tag` block with `setHeader(event, "X-Robots-Tag", value)` whenever `robotsTagFor(pathname, process.env.APP_ENV)` returns a value; keep it before the exempt-path and blocked-agent checks so every response carries it; leave blocking and rate limiting unchanged. Update `tests/unit/server-bot-protection.test.ts`: the assertion near line 131 (non-production header equals exactly `"noindex, nofollow"`) now expects `ROBOTS_NOINDEX`, and the one near line 138 (no header in production) now applies only to allowlisted or asset paths. These are the only intended edits to existing tests
- [x] T010 [US1] Create `src/composables/useRobotsMeta.ts` (reads `useRoute().path`, calls `useSeoMeta({ robots })` with `ROBOTS_NOINDEX` unless `isIndexable`; import `seo-rules` with the relative path `../../seo-rules`, because Vitest only aliases `~` and `@`, not `~~`) and call it once in `src/app.vue` so the meta tag is in the server-rendered head
- [x] T011 [US1] Add a comment block to `server/utils/robots.ts` stating that protected public pages must never be added to `PRIVATE_PATHS` because crawlers must be able to read their noindex (tested by T005)
- [x] T012 [US1] Validate with quickstart section 1: production build with `APP_ENV=production`, curl the header on `/players/<id>`, `/roster`, `/statistics`, `/games/<slug>`, `/`, then `/schedule` (no noindex); repeat a protected request twice to hit the SWR cache; view-source shows the robots meta

**Checkpoint**: US1 is complete and shippable on its own (MVP).

---

## Phase 4: User Story 2 - New pages are covered by default (Priority: P2)

**Goal**: a page added later is protected without anyone remembering to do it; becoming indexable needs a deliberate allowlist change.

**Independent Test**: add a throwaway page under `src/pages`, confirm the audit test fails only when it is wrongly allowlisted and that the page is noindex by default.

- [x] T013 [P] [US2] Create `tests/unit/seo-pages-audit.test.ts`: list every file under `src/pages` (excluding `__tests__`), derive its route path (`[id]` and `[slug]` become `:param` segments), and assert the set of routes for which `isIndexable` is true equals exactly `/schedule` and `/tournaments`; fail with a message telling the author to confirm the page shows no player data before allowlisting
- [x] T014 [P] [US2] Add to `tests/unit/seo-rules.test.ts` a guard: every `INDEXABLE_PATHS` entry starts with `/`, has no `*` or `:` and is not a protected path (`/`, `/roster`, `/players...`, `/statistics...`, `/games...`)
- [x] T015 [US2] Add `docs/guides/SEO_INDEXING.md` (what is protected and why, how to allowlist a page, the "page must show no player data" rule, the `robots.txt` caveat, the manual search-engine removal step for names already indexed, and a post-release checklist: request removal in the major engines' tools, then re-check by searching a player's name with the club name after 8 weeks (SC-002)) and one line under Code Style / Frontend in `AGENTS.md` pointing to it

**Checkpoint**: US1 plus US2 deliver the full privacy requirement.

---

## Phase 5: User Story 4 - Share a player or statistics page (Priority: P2)

**Goal**: an icon-only share button opens the device share sheet (or copies the link) on the player page and at the far right of the statistics tabs row.

**Independent Test**: quickstart section 2 on a phone and on a desktop without a share sheet.

### Tests (write first, must fail)

- [x] T016 [P] [US4] Add the `share` messages to `i18n/locales/es.json`: `share.compartir` ("Compartir"), `share.enlaceCopiado` ("Enlace copiado"), `share.noSePudoCompartir` ("No se pudo compartir el enlace"); confirm `tests/unit/i18n-keys.test.ts` stays green
- [x] T017 [P] [US4] Create `src/composables/__tests__/useSharePage.test.ts`: with `navigator.share` mocked it is called with `{ title, url }` and no toast shows; an `AbortError` rejection is swallowed with no toast (FR-019); without `navigator.share` it calls `navigator.clipboard.writeText(url)` and toasts `share.enlaceCopiado`; if the clipboard rejects it toasts `share.noSePudoCompartir`; the default url is the public origin (`appUrl`) plus `route.fullPath` including query (FR-020)
- [x] T018 [P] [US4] Create `src/components/ui/__tests__/ShareButton.test.ts`: renders a native button with icon `mdi:share-variant`, `aria-label` equal to the Spanish `share.compartir`, no visible text, and click triggers `useSharePage` with the given `title`
- [x] T019 [P] [US4] Create `src/components/pages/statistics/__tests__/StatisticsSubNav.test.ts`: the share button is inside the same container as the tab links, after them, with the `ml-auto` class; it is absent when `usePublicSettings().statisticsPublic` is false (FR-021); the existing tab links and active state are unchanged; the button's visibility is the same on the server-rendered and hydrated output (no flicker when the public settings are already loaded)
- [x] T020 [P] [US4] Create `src/pages/players/__tests__/share-button.test.ts` (leave the existing `id-year-filter.test.ts` untouched): with a loaded player the page shows the share button with the player's full name as title; while pending or not found it does not
- [x] T036 [P] [US4] Create `tests/unit/share-button-scope.test.ts` (FR-021, SC-008): the `sheet` layout (main site menu), the `admin` layout and the home links render no share button; only `StatisticsSubNav` and the player page do

### Implementation

- [x] T021 [US4] Create `src/composables/useSharePage.ts` per research R6: `share({ title, url? })`, native share first, clipboard fallback with `useToast()` from `@nuxt/ui/composables`, default url from `useRuntimeConfig().public.appUrl` (fall back to `useRequestURL().origin`) plus `useRoute().fullPath`; read the route only, never write it
- [x] T022 [US4] Create `src/components/ui/ShareButton.vue` (`UButton`, icon `mdi:share-variant`, icon-only, `aria-label` and title from `t("share.compartir")`, props `title: string` and `url?: string`, sheet focus style with `--sheet-*` tokens)
- [x] T023 [US4] Update `src/components/pages/statistics/StatisticsSubNav.vue`: render `UiShareButton` after the `<ul>` inside the existing container with `ml-auto shrink-0`, title read from `document.title` at click time (pass a getter or resolve inside the click handler), shown only while `usePublicSettings().statisticsPublic` is true; keep the row wrapping correctly so the button stays visible on narrow screens
- [x] T024 [US4] Update `src/pages/players/[id].vue`: put `UiShareButton` beside the `UiSheetTitle` (small flex row, `v-if="player"`) with title `${player.firstName} ${player.lastName}`; keep the page a routing entry point (no new template block over about 30 lines; extract a small `components/pages/player/PlayerTitleRow.vue` if it grows)
- [x] T025 [US4] Validate with quickstart section 2 (phone share sheet, desktop copy toast with query string preserved, tabs wrapped on a narrow viewport, button hidden when public statistics is turned off in `/admin/settings`, and no flicker of the button on a hard reload of a statistics page)

**Checkpoint**: US4 works independently of US1-US3.

---

## Phase 6: User Story 3 - Visible progress when moving between pages (Priority: P3)

**Goal**: a page-level loading bar on path-changing navigations only (reworked from a spinner after review).

**Independent Test**: quickstart section 3 with network throttling.

### Tests (write first, must fail)

- [x] T026 [P] [US3] Create `src/composables/__tests__/usePageNavigationLoading.test.ts` with fake timers: a path change keeps `isLoading` false before 200 ms and true after; `page:finish` before 200 ms means it never turns true; query-only and hash-only changes never start it; a navigation error or cancel clears it; a second navigation does not leave two timers; the 15 s safety timeout clears a stuck state
- [x] T027 [P] [US3] Create `src/components/ui/__tests__/PageLoadingSpinner.test.ts`: not rendered while idle; when loading it renders `role="status"` with the Spanish `loading.cargandoPagina` label; the spinning class is gated behind `motion-safe` so reduced-motion users get a static icon; no hex colors in the markup

### Implementation

- [x] T028 [P] [US3] Add `loading.cargandoPagina` ("Cargando página") to `i18n/locales/es.json`
- [x] T029 [US3] Create `src/composables/usePageNavigationLoading.ts` per research R9: `router.beforeEach` starts a 200 ms timer only when `to.path !== from.path`; the `page:finish` app hook, `router.onError` and a failed `afterEach` clear it; a 15 s timeout always clears it; expose `isLoading`; read-only on the route
- [x] T030 [US3] Create `src/components/ui/PageLoadingSpinner.vue` (fixed overlay that does not shift layout, `UIcon` `mdi:loading` with `motion-safe:animate-spin`, sheet tokens, `role="status"` with a visually hidden label) and mount it once in `src/app.vue` outside `NuxtPage` so public and admin layouts both get it (edit after T010 to avoid conflicts in the same file)
- [x] T031 [US3] Validate with quickstart section 3 (throttled Plantilla to Calendario shows and hides the spinner; schedule filter change shows none; reduced motion is static; admin routes also show it)

**Checkpoint**: all four stories independently functional.

---

## Phase 7: Polish & Cross-Cutting

- [x] T032 [P] Add `## [Unreleased]` entries (no version bump) for the indexing rule, the share button and the loading spinner in `CHANGELOG.md` (root) and `packages/frontend/CHANGELOG.md`
- [x] T033 [P] Add an e2e smoke test in `tests/e2e/` (Playwright): player page and a statistics page each show the share button; protected pages return the robots meta (production-like build); with throttled network a path change (including a param-only change such as `/players/1` to `/players/2`, and a layout change) shows the spinner and then hides it, while a query-only change on `/schedule` never shows it
- [x] T034 Run `npm run test:all` and `npm run lint:all` from the repo root; existing page tests must pass without edits (SC-004); check coverage on new files is at least 80% (including `seo-rules.ts` and `server/utils/**` once T036 is done)
- [x] T035 Walk through all of `quickstart.md` once end to end and fix any gap found
- [x] T037 Extend `vitest.config.ts` `coverage.include` with `seo-rules.ts` and `server/utils/**/*.ts` so the 80% target for the indexing code can be measured (do before T034)

---

## Dependencies & Execution Order

- **Phase 1** then **Phase 2** (T002) first. T002 blocks US1 and US2.
- **US1** (T003-T012) is the MVP. T008 depends on T002 and T004; T009 on T008; T010 on T002 and T006.
- **US2** (T013-T015) depends on T002 and can start as soon as T002 is done; T015 is independent of code.
- **US4** (T016-T025) and **US3** (T026-T031) do not depend on US1 or US2 and can run in parallel with them, except that `src/app.vue` is edited by T010 (US1) and T030 (US3): do T010 first, then T030.
- **Polish** last. T036 (US4 negative test) belongs with the US4 tests; T037 (coverage config) must precede T034. IDs T036 and T037 were added after the first numbering, so they appear out of numeric order.
- Inside each story: tests (fail) then implementation then validation.

### Parallel opportunities

- After T002: T003-T007 together; T013-T014 together with them.
- US4 tests T016-T020 together; US3 tests T026-T028 together; US4 and US3 as two parallel streams (one developer each).

## Implementation Strategy

1. **MVP**: Phases 1-3 (US1) ships the privacy protection alone.
2. Add US2 (guardrails and docs), then US4 (share) and US3 (spinner) in any order; each is releasable on its own.
3. Do not bump versions here; the release is cut separately with the `create-release` skill.
