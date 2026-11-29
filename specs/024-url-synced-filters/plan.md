# Implementation Plan: URL-Synced Filters

**Branch**: `feat/024-url-synced-filters` | **Date**: 2026-11-25 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/024-url-synced-filters/spec.md`

## Summary

Every public and admin page that shows list filters will keep those filters in the query string, named after the control id, populated on first render (SSR included) and synced both ways. The work is one reusable composable, `useUrlFilter`, built on top of the existing `useQueryParams` (the constitution's only authorised URL abstraction), then a migration of each page in the inventory onto it. The URL becomes the single source of truth: page-local `ref`s that mirror filter values are removed. The existing `/login?redirect=<fullPath>` flow already preserves filter params for admin links, so no auth change is needed beyond a regression test.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Node >= 23

**Primary Dependencies**: Nuxt 4, Vue 3 (`<script setup>`), vue-router (via Nuxt), Pinia, `@nuxt/ui` 4, `@nuxtjs/i18n` (es), `@ministrosfc/shared` (`OPTION_FILTER_ALL`, enums)

**Storage**: N/A (no CMS or schema change; filtering stays on existing endpoints or client-side)

**Testing**: Vitest + Vue Test Utils (unit, TDD), Playwright (e2e, read-only against dev DB)

**Target Platform**: Browser + Nuxt SSR, `packages/frontend` only

**Project Type**: web (frontend package only)

**Performance Goals**: typing in search adds no more than one history entry per search session; no request per keystroke beyond the existing debounce behaviour

**Constraints**: no flash of unfiltered content on direct load; existing shared URLs keep working; sheet design system for public pages; all new strings through `t()`

**Scale/Scope**: 9 public routes (roster, schedule, tournaments, player year, 6 statistics pages) and 3 admin lists with filters (+ pending approvals refactor, + 3 admin table sorts as P3)

## Constitution Check

*GATE: passes before research; re-checked after Phase 1.*

| Gate | Status | Notes |
|------|--------|-------|
| I. Feature-driven architecture | PASS | Frontend-only slice under `composables/` and `components/pages/*` |
| II. Spec before implementation | PASS | `spec.md` exists and is validated |
| III. Plan-driven | PASS | This plan, research, data model, contract, quickstart |
| IV. TDD, 80% coverage | PASS (planned) | Tasks put failing composable tests before implementation; one failing page test per migrated page |
| V. Page decomposition / meta | PASS (planned) | Pages touched keep `definePageMeta`; inline template blocks over ~30 lines are extracted when a page is migrated |
| VI. URL query management (NON-NEGOTIABLE) | PASS with one amendment | Only `useQueryParams` touches the router. It gains a `replace` write mode and a multi-key write (see research R2). The principle text lists "three methods", so a MINOR constitution amendment lands first (T003), before any code that uses the new options |
| VII. Shared types | PASS | Filter enums come from `@ministrosfc/shared`; no duplicated DTOs |
| VIII. Changelog | PASS (planned) | Root and frontend `CHANGELOG.md` entries, version bump per package rules |

**Known violations being fixed by this feature**: `admin/games/index.vue`, `admin/users/pending-approvals.vue` and the new targets keep local `ref` copies of URL filter state, which Principle VI forbids. Migration removes them.

**Post-design re-check**: unchanged; no new violations introduced. Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/024-url-synced-filters/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── use-url-filter.md
├── checklists/requirements.md
└── tasks.md            # created by /speckit.tasks
```

### Source Code (repository root)

```text
packages/frontend/
├── src/
│   ├── composables/
│   │   ├── useQueryParams.ts          # + replace option, + setMany
│   │   ├── useUrlFilter.ts            # NEW: single-filter binding (text | enum | id)
│   │   ├── useUrlFilters.ts           # NEW: group of filters + reset + reset page
│   │   └── useStatsFilters.ts         # re-implemented on useUrlFilter, same exports
│   ├── utils/urlFilters.ts            # NEW: pure parse/serialise helpers (enum guard, trim, first-of-array)
│   ├── pages/
│   │   ├── roster.vue, schedule.vue, tournaments/index.vue
│   │   └── admin/{players,games}/index.vue, admin/users/pending-approvals.vue
│   └── components/ui/Filter/          # NEW only if a shared sheet-styled filter bar is needed
├── i18n/locales/es.json               # new keys only (e.g. common.limpiarFiltros)
├── src/**/__tests__/                  # unit tests live next to the file under test
│   ├── composables/__tests__/useUrlFilter.test.ts, useUrlFilters.test.ts, useQueryParams.test.ts
│   ├── utils/__tests__/urlFilters.test.ts
│   └── pages/**/__tests__/*-filters.test.ts   # one per migrated page
└── tests/e2e/url-filters.spec.ts      # public roster + admin players shareable-link flows
```

**Structure Decision**: frontend-only. No changes to `packages/cms` or `packages/shared` unless the inventory reveals a filter enum that only exists as raw strings (then add it to shared per the repo rule).

## Design Decisions

1. **One binding per control, URL through `useQueryParams` only.** `useUrlFilter(id, options)` returns a writable `computed` whose getter reads the URL (normalised and validated) and whose setter writes it. No local ref copy exists, so URL and control cannot drift (FR-004, Principle VI). Reads (`get`) and writes (`set`, `setMany`) go through `useQueryParams`; `useUrlFilter` never touches `useRoute()` or `useRouter()` (FR-016).
2. **Param name equals control id** (FR-002). Existing names are kept where links already exist: admin games `status`, `result`, `opponentTeamId`; statistics `year`, `tournament`, `rivalId`, `playerId`, `playerStatus`, `playerSearch`, `playgroundId`; player `year`; pending approvals `search`, `page`, `limit`, `orphanSearch`. New ids: roster `search`, `positionFilter`, `statusFilter`; schedule `view`, `opponentFilter`; tournaments `formatFilter`; admin players `search`, `statusFilter`, `posFilter`. Each field's DOM `id` is set to the same string.
3. **The default is never written to the URL** (FR-006, FR-017). A filter whose "all" option is its default uses `allValue` as implicit default: absent param means "all", selecting "all" removes the key, incoming "all" is canonicalised away. A filter with a different default (roster status) writes "all" explicitly. `defaultValue` may be reactive. The roster status default is `ACTIVE` when signed out and "all" when signed in; the dropdown is open to everyone; entry links are plain `/roster` (FR-018). **Risk**: auth state exists only in the browser, so the server render always uses the signed-out default (`ACTIVE`); a signed-in user may see a refetch from `ACTIVE` to "all" after hydration (T016 tests and measures this).
4. **Validation by option set.** Enum filters declare allowed values; anything else resolves to the default and the key is cleaned from the URL with a `replace` (FR-007). Id filters (rival, tournament) validate after their options load (R4).
5. **Text writes use `replace` with debounce; discrete writes use `push`** (FR-005).
6. **Pagination resets** when any non-page filter changes (spec edge case) via `useUrlFilters({ resetPage: "page" })`.
7. **Role-gated filters** (none today) declare `visibleWhen`; when false the param is ignored and not written (FR-010).
8. **Data refresh keys off the filter values**, not `route.query`, so unrelated params (`redirect`) do not trigger fetches. SSR pages pass the filter computeds to `useAsyncData({ watch })`; statistics pages stay client-only (`server: false`): they are `requiresAuth` and the access token lives in the browser, so the server render has no credentials. They already take their filters synchronously from the URL, send them in the first request and render their `pending` loading state meanwhile, which meets SC-002 without server rendering. The hydration mismatch noted in spec 023 is a separate deferred item.
9. **Admin protection** is already correct: `middleware/auth.ts` redirects to `/login?redirect=<encoded fullPath>` and `login.vue`/onboarding replay it, validated through `resolveReturnUrl`. We add a regression test only (FR-009).
10. **Sorting (P3)** is deferred behind the inventory result: admin teams/playgrounds/tournaments use a `columnSorting` table state; map it to `sort` and `order` params only if the Nuxt UI table exposes it cleanly (R6). If not, record as deferred in the spec's Delivery status.

## Risks and Rollback

| Risk | Mitigation |
|------|------------|
| Hydration mismatch when SSR renders URL-derived values | Getter reads the same route on server and client; e2e checks the first paint of a filtered link |
| Typing triggers navigation and refetch storms | Debounce text, `replace`, fetch only on value change |
| Breaking shared statistics links | Keep names and semantics; the existing `useStatsFilters.spec.ts` stays green unchanged |
| Constitution wording conflict (replace, multi-key) | Add the options to `useQueryParams` and amend Principle VI (MINOR) in the same PR |
| Options not yet loaded when URL carries an id | Hold the raw value, validate once options arrive (R4) |

Rollback: each page migration is an independent commit; reverting a page restores its previous behaviour. The composable change in `useQueryParams` is additive.

## Phase Outputs

- Phase 0: [research.md](./research.md)
- Phase 1: [data-model.md](./data-model.md), [contracts/use-url-filter.md](./contracts/use-url-filter.md), [quickstart.md](./quickstart.md)
