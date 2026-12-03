# Implementation Plan: Keep Player Data Out of Search Engines, Share Button and Page Loading Indicator

**Branch**: `feat/037-skip-players-from-seo` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/037-skip-players-from-seo/spec.md`

## Summary

Three frontend-only slices, no API, database or shared-type change:

1. **No player data in search results (P1/P2).** Flip the site from "indexable unless stated" to "not indexable unless allowlisted". A Nitro server middleware adds `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` to every page response (so it is in the first response, before hydration and also on cached responses), and the app adds the matching `<meta name="robots">` by default. The only exceptions are routes in one allowlist module, `packages/frontend/seo-rules.ts`, consumed by both the server and the app. `robots.txt` keeps its current private-route disallows and must never disallow a protected public page (a crawler that cannot fetch a page cannot see its `noindex`). No sitemap exists and none is added.
2. **Share button (P2).** One reusable `UiShareButton` (icon `mdi:share-variant`, icon-only) backed by a `useSharePage` composable: native `navigator.share` when available, clipboard copy plus toast otherwise. It is placed at the far right of `StatisticsSubNav` (all statistics pages through the statistics layout, hidden while statistics need sign-in) and next to the title on `players/[id]`.
3. **Page loading bar (P3).** A YouTube-style `UiPageLoadingBar` (thin blue bar under the navigation header that fills left to right) in the sheet and admin layouts, driven by a `usePageNavigationLoading` composable: starts (after about 200 ms) when a navigation changes `path`, ends on `page:finish`, navigation error or a safety timeout. Query-only and hash-only changes never start it.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js >= 23

**Primary Dependencies**: Nuxt 4.4.2, Vue 3 (`<script setup>`), `@nuxt/ui` 4.7.1 (`UButton`, `UIcon`, `useToast`), `@nuxtjs/i18n` (Spanish), Nitro (h3). No new dependencies.

**Storage**: N/A (no persistence, no cookie; nothing stored)

**Testing**: Vitest + Vue Test Utils (`packages/frontend/tests/unit`, `src/**/__tests__`), including server-utility tests like `tests/unit/server-robots.test.ts`; Playwright smoke for header and button (existing `tests/e2e`)

**Target Platform**: Browser (mobile first) plus Nitro SSR on Fly.io

**Project Type**: Web application (monorepo); only `packages/frontend` changes

**Performance Goals**: Header work is a string lookup per request; the loading bar adds no request and no layout shift; fast navigations (< 200 ms) show nothing

**Constraints**: Header must be present on cache hits of the Nitro SWR page cache; must not change what human visitors see (FR-008); Spanish only through `t()`; sheet design tokens only (no hex, no Tailwind palette classes); URL query is touched only through `useQueryParams` (the spinner and share button only read it)

**Scale/Scope**: About 45 routes covered by one rule; 8 pages get the share button (7 statistics pages through one shared nav, plus the player page); 1 app-level spinner

## Constitution Check

*GATE: passed before Phase 0; re-checked after Phase 1 design (still passes).*

| Principle | Result |
|-----------|--------|
| I Feature-driven | Pass: one scoped feature with user-visible outcomes. Three slices are independently shippable (spec priorities). |
| II Spec-first | Pass: `spec.md` exists with a passing quality checklist. |
| III Plan-driven | Pass: this plan, research, data model, contracts and quickstart. |
| IV TDD | Pass by plan: every task writes the failing test first (server header rules, seo-rules allowlist, `useSharePage`, `UiShareButton`, `StatisticsSubNav`, `usePageNavigationLoading`). Target 80%+ on new code. |
| V Component isolation | Pass: `UiShareButton`, `UiPageLoadingBar` are leaf components under `components/ui/`; logic lives in composables; pages stay routing entry points (the player page only gets one small component in its header). No new page, so no new `definePageMeta` needed; existing pages keep theirs. |
| V Page meta | Pass: no page access policy changes. Indexing is document metadata, kept out of `definePageMeta` (set in `app.vue` / server middleware, as the constitution requires for SEO metadata). |
| VI Query params | Pass: no route query writes. The loading state compares `to.path`/`from.path`; the share button reads `route.fullPath`. Neither calls `router.push({ query })`. |
| VII Shared types | Pass: no type is shared across packages. `seo-rules.ts` is frontend-only (server and app are the same package). |
| VIII Changelog | Pass by plan: `[Unreleased]` entries in root and `packages/frontend/CHANGELOG.md`; no version bump in this feature (user decides at release). |
| Dependencies | Pass: none added. |
| Security/privacy | Pass: no secret, no new data collected; header strengthens privacy. |

No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/037-skip-players-from-seo/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── robots-and-indexing.md
│   ├── share-button.md
│   └── page-loading-bar.md
├── checklists/requirements.md
└── tasks.md              # created by /speckit.tasks
```

### Source Code (repository root)

```text
packages/frontend/
├── seo-rules.ts                                   # NEW: indexable-route allowlist + isIndexable(path)
├── server/
│   ├── middleware/bot-protection.ts               # CHANGE: replace the non-prod-only header with the shared rule
│   └── utils/
│       ├── robots-tag.ts                          # NEW: robotsTagFor(pathname, appEnv)
│       └── robots.ts                              # CHANGE: comment only, never list protected pages
├── src/
│   ├── app.vue                                    # CHANGE: default robots meta + usePageNavigationLoading()
│   ├── components/
│   │   ├── pages/statistics/StatisticsSubNav.vue  # CHANGE: share button at the far right of the tabs row
│   │   └── ui/
│   │       ├── ShareButton.vue                    # NEW: icon-only share button
│   │       └── PageLoadingBar.vue                 # NEW: page-level loading bar (placed in the sheet and admin layouts)
│   ├── composables/
│   │   ├── useSharePage.ts                        # NEW: native share, copy fallback, toast
│   │   └── usePageNavigationLoading.ts            # NEW: path-change loading state
│   └── pages/players/[id].vue                     # CHANGE: share button beside the title (no new template block over ~30 lines)
├── i18n/locales/es.json                           # CHANGE: share.* and loading.* keys
└── tests/unit/ (+ src/**/__tests__)               # NEW tests listed in quickstart.md
```

**Structure Decision**: single package change in `packages/frontend`. The indexing rule lives in one root-level module (like `route-rules.ts`) so the Nitro middleware and the Nuxt app cannot drift. The CMS and `@ministrosfc/shared` are untouched.

## Key Decisions

- **Allowlist, not denylist (FR-004).** New pages are noindex by default. The allowlist starts with `/schedule` and `/tournaments` (exact paths only). `/` is excluded because the home page shows top scorers (player names); `/tournaments/{id}` is excluded because it lists scorers; `/games/**` is excluded because it shows lineups.
- **Header plus meta.** The header covers every response (including non-HTML and cached SWR hits, because middleware runs on each request); the meta tag is a belt-and-braces default that also makes the rule testable in component tests.
- **`robots.txt`.** Unchanged for private routes (they redirect anonymous visitors and show no names). A unit test asserts no protected public path (`/players`, `/roster`, `/statistics`, `/games`, `/tournaments`, `/`) is ever disallowed.
- **Own loading bar driven by path comparison, not Nuxt's `NuxtLoadingIndicator`.** The bar follows the app's own sheet tokens, sits under each layout's header, and for query-only changes to be excluded; a router `beforeEach` path check plus `page:finish` gives both deterministically and is unit-testable.
- **Share URL** is `appUrl + route.fullPath` (the existing public-origin pattern used for Open Graph), so filters are included (FR-020) and the origin is stable behind the proxy.
- **Open point for the owner** (not blocking): the home page is not indexable under this rule. If the club later wants `/` found by search, remove the scorers from it first, then add `/` to the allowlist.
