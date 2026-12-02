# Implementation Plan: Public Statistics (Feature Flag) & Active-Player Explainer

**Branch**: `feat/028-public-statistics-active-alert` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/028-public-statistics-active-alert/spec.md`. Planning direction (revised 2026-12-02, second pass): the notice is a plain Nuxt UI `UAlert` inside a single reusable component, unrelated to the feature flag, and dismissible with the choice stored in a typed JSON settings cookie (`useSettingsCookies`); `GET /api/v1/settings` serves both admins and the public (no `/public` suffix); only GET statistics requests become public; public access is controlled by a new boolean "feature flags" setting that defaults to **on**; the mechanism and the cookie helper are documented for future agents.

## Summary

Add a boolean setting type and a "Feature flags" section to the admin settings, with one flag, `Hacer públicas las estadísticas` (default **on**). When on, the statistics GET endpoints and pages are open to anonymous visitors; when an admin turns it off, behavior returns to the pre-feature state, enforced in both the API and the frontend. The settings resource `GET /api/v1/settings` returns every setting to admins and only registry entries marked `public` to everyone else, so the frontend reads the flag and the active-player minimum from it. A zero-prop component `UiPlayerActiveRuleNotice` renders a dismissible `UAlert` (`variant="soft" color="info"`) with the Spanish rule text above each public status filter, whatever the flag says. Dismissal is saved through a new typed `useSettingsCookies` composable (`get`, `set`, `remove`) over one JSON site cookie. A feature-flag guide, a settings-cookie guide and updates to `AGENTS.md`, `.claude/rules/*` and the CMS architecture overview make the mechanisms discoverable.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Node >= 23

**Primary Dependencies**: Nuxt 4.4 / Vue 3 (`<script setup>`), `@nuxt/ui` 4.7.1 (`UAlert` with `close`, `USwitch`), Pinia, `@nuxtjs/i18n` (es); Express + Zod + Prisma. No new dependency (cookie validators are hand-written type guards; the frontend has no Zod).

**Storage**: PostgreSQL, existing `AppSetting` table (`value` is `Json`, so booleans fit). No schema change, no migration. Browser: one site cookie `mfc-settings` holding a JSON object.

**Testing**: Vitest + Vue Test Utils (frontend), Jest + supertest (CMS)

**Target Platform**: SSR web app (Nuxt) + REST API

**Project Type**: web application (npm-workspaces monorepo)

**Performance Goals**: no extra blocking request for the notice; the HTTP settings read is cached 60 s and shared by the notice, the flag and the route guard through one frontend fetch. The CMS reads the flag once per request on the six gated statistics routes (one small indexed lookup, stored in `res.locals.featureEnabled` and reused by the handler); no in-process cache is added, so a flag change applies on the next request.

**Constraints**: flag defaults to on (registry default, no stored row needed); no hardcoded strings (i18n, except admin pages that follow their current convention); admin area untouched apart from the settings page; no mutating endpoint ever becomes public; the API (never the client) decides access

**Scale/Scope**: 1 setting type, 2 settings (1 new), 1 route changed (`GET /settings`), 6 statistics routes with a flag-aware guard, 1 cookie composable, ~12 frontend files, 2 new guides + 5 doc/rule updates

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| II Spec-first | PASS | `spec.md` amended and re-validated |
| III Plan-driven | PASS | this plan, including the "Risks & Rollback" section (risks, mitigations, rollback procedure) |
| IV TDD, 80% coverage | PASS (gate for tasks) | tests precede each implementation task; flag on/off matrix covered for every endpoint |
| V Component isolation / reuse | PASS | one component, `UiPlayerActiveRuleNotice`, zero props; pages only drop it in; cookie logic lives in a composable plus a pure util, not in components |
| V Page meta | PASS, with amendment | every touched page keeps `definePageMeta`; the conditional-public policy is a new access category (`publicWhenFlag`) that the constitution table does not list yet, so task T058 amends the constitution (separate, explicit update, v1.13.0) |
| VI URL query params | PASS | untouched |
| VII Shared types | PASS | boolean setting definitions and DTO union in `@ministrosfc/shared`; `AppSettingKey` enum extended; no frontend re-declaration |
| CMS domain types | PASS | boolean value validation added to `types/settings/queries.ts`; no inline schemas in routes |
| Enums over literals (AGENTS.md) | PASS | flag key is an `AppSettingKey` member; section is a `SettingSection` enum; cookie keys are a `SettingsCookieKey` enum |
| Shared types (VII) for the cookie | PASS | the cookie shape is frontend-only, so it stays in `packages/frontend`; nothing crosses packages |
| Docs for future agents (AGENTS.md "Specs" / changelog) | PASS (gate for tasks) | docs tasks are part of the definition of done |
| VIII Changelog | PASS (gate for release) | root + `cms`, `frontend`, `shared` `[Unreleased]` entries |

Post-design re-check: PASS.

## Project Structure

### Documentation (this feature)

```text
specs/028-public-statistics-active-alert/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── settings.md
│   └── statistics-access.md
└── tasks.md             # created by /speckit.tasks
```

### Source Code (repository root)

```text
packages/
├── shared/src/types/settings.ts                # + BooleanSettingDefinition, SettingSection, public flag, FEATURE_STATISTICS_PUBLIC, DTO union
├── cms/
│   ├── src/types/settings/{queries,responses}.ts   # boolean value schema + messages
│   ├── src/middleware/feature-access.ts            # new: requireAuthUnlessFeature(key)
│   ├── src/services/SettingsService.ts             # list(visibility), boolean handling, isEnabled(key)
│   ├── src/routes/settings.ts                      # GET / → optionalAuthenticate, admin sees all, others public subset
│   ├── src/routes/statistics.ts                    # six gated GETs use requireAuthUnlessFeature
│   └── tests/...                                   # settings visibility, flag on/off per endpoint, mutations stay protected
└── frontend/
    ├── i18n/locales/es.json                        # + playerActiveRule.*, adminSettings.sections.*, adminSettings.statisticsPublic.* (login prompt keys stay: the flag-off overview still uses them)
    ├── src/composables/usePublicSettings.ts        # new: one cached GET /settings; minActiveGames, statisticsPublic
    ├── src/composables/useStatisticsAccess.ts      # new: canViewFullStatistics = authenticated || statisticsPublic
    ├── src/composables/useSettingsCookies.ts       # new: get / set / remove over the typed JSON cookie (shared useState + useCookie)
    ├── src/utils/settingsCookie.ts                 # new: SettingsCookieKey enum, SettingsCookieValues, type-guard validators, parse/serialize (pure)
    ├── src/components/ui/Player/ActiveRuleNotice.vue  # new: dismissible UAlert soft/info + t(); no flag dependency
    ├── src/middleware/auth.ts                      # + meta publicWhenFlag
    ├── src/components/pages/admin/settings/*       # sections; boolean toggle row
    ├── src/composables/admin/useAppSettings.ts     # value: number | boolean
    ├── src/layouts/statistics-private.vue          # removed
    ├── src/layouts/sheet.vue, StatisticsSubNav.vue # branch on useStatisticsAccess
    ├── src/pages/statistics/**                     # layout "statistics", publicWhenFlag, notice, access composable
    └── src/pages/roster.vue                        # notice above status filter

docs/guides/FEATURE_FLAGS.md                    # new: how flags work, how to add one
docs/guides/SETTINGS_COOKIE.md                  # new: how to add a visitor preference
AGENTS.md                                       # new "Feature flags" decision + settings cookie rule
.claude/rules/cms-backend.md                    # flag guard + settings visibility rules
.claude/rules/frontend-shared-contracts.md      # useStatisticsAccess / useSettingsCookies rules
.claude/skills/web-coder/SKILL.md               # pointer to both guides
packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md  # "Player Status and Settings": GET /settings is no longer admin-only; flags section
```

**Structure Decision**: Existing monorepo. Settings stay one registry-backed resource; visibility and section are registry attributes, so adding a future flag is one definition plus one i18n label.

## Design Decisions

1. **Notice**: `UiPlayerActiveRuleNotice.vue` contains `<UAlert v-if="!dismissed" variant="soft" color="info" close :description="t(...)" @update:open="dismiss" />` (in Nuxt UI 4.7.1 `close` shows the button and emits `update:open`; the alert does not hide itself, so the component does). No generic wrapper, no flag dependency. Non-invasive: description only (no title), small type, immediate render with defaults, no spinner, dismissible.
2. **One settings resource**: `GET /api/v1/settings` uses `optionalAuthenticate`; admins get every setting, anyone else gets only `public: true` ones, in the same `AppSettingDTO` shape. Responses carry `Vary: Authorization` and are cached `private` for authenticated callers, `public, max-age=60` for anonymous. `PATCH /settings/:key` stays admin-only.
3. **Boolean settings**: registry gets a discriminated union (`integer` | `boolean`), a `section` (`PLAYERS`, `FEATURE_FLAGS`) and `public`. The window size (4) is read from `PLAYER_STATUS_WINDOW_GAMES` in shared, not from the API.
4. **Flag enforcement**: `requireAuthUnlessFeature(AppSettingKey.FEATURE_STATISTICS_PUBLIC)` stores the flag in `res.locals.featureEnabled` and runs `optionalAuthenticate` when the flag is on and `authenticate` when off. Applied only to the six GET statistics routes that are gated today. Cache header is `public, max-age=300` when on, `private, max-age=300` when off.
5. **Frontend gating**: new route meta `publicWhenFlag` (applied to the four gated pages and to `rivals/[id].vue`, whose data endpoint follows the flag too); `usePublicSettings()` is awaitable so the auth middleware waits for the flag before deciding, then skips the sign-in redirect when it is on. `useStatisticsAccess()` is the single place that decides whether full statistics UI is shown (sub-nav, overview header, top-scorers filters, main nav link, route guard). A failed settings read falls back to the registry default (on) on screen; the API still enforces the real flag.
6. **Default**: flag **on** via the registry default; no migration or seed row. Fresh and existing environments are public after deploy; an admin can switch it off. Because "missing row" means on, the guard logic must treat default and stored values identically.
7. **Settings cookie**: one cookie `mfc-settings` (path `/`, `SameSite=Lax`, `Secure` over HTTPS, 1 year, not HttpOnly) with a JSON object. `useSettingsCookies()` returns `get(key)`, `set(key, value)`, `remove(key)`; keys are the `SettingsCookieKey` enum and values are typed by `SettingsCookieValues`, so wrong keys and values fail to compile. At run time `set` runs the key's type guard and returns `false` without writing when the value is invalid; reads parse defensively (bad JSON, unknown keys or wrong value types are dropped). State is held in `useState` so every component shares it and SSR hydrates it from the request cookie (no flash).
8. **Documentation as a deliverable**: the guides and rule updates are tasks with the same priority as the code; the CMS overview sentence "`GET /settings` … Admin only" is corrected.

## Risks & Rollback

| Risk | Likelihood / impact | Mitigation |
|------|---------------------|------------|
| Private data exposed when endpoints open | Low / High | T003 audits the six DTOs before any route opens; T019 asserts no `email`, `userId` or `phone` in responses |
| A flag could open a mutating route | Low / High | Guard is applied only to six GETs; T020 asserts mutating routes keep their guards; documented rule in `FEATURE_FLAGS.md` |
| Stale public cache after the flag is turned off | Medium / Low | `public, max-age=300` only while on; accepted lag of up to 5 minutes (spec SC-002); `private` when off |
| Client reads the flag wrongly (failed fetch, slow fetch) | Medium / Low | The API is the authority and returns 401 when off; `usePublicSettings` is awaitable (T011) and falls back to the registry default |
| Visitor cookie corrupted or blocked | Medium / Low | Defensive parsing, `set` never throws, in-memory fallback (T034, T035) |
| Stored override values break the typed registry | Low / Medium | Boolean validation (T007); `toDto` ignores non-matching stored types and uses the default |
| Role check regression on `GET /settings` | Low / High | Admin view uses `UserRole.ADMIN`; T004 covers anonymous, non-admin and admin responses |

**Rollback procedure**
1. **Instant, no deploy**: an admin turns "Hacer públicas las estadísticas" off in `/admin/settings`. The six routes require a token again and the pages redirect to login; effective on the next request, with at most 5 minutes of lag for cached public responses.
2. **Code rollback**: revert the feature commits in reverse order (docs, frontend, CMS statistics guard, settings route, shared registry). No data migration exists, so there is nothing to undo in the database.
3. **Stored data**: an `AppSetting` row for `features.statisticsPublic` is harmless after a code rollback (unknown keys are never read); delete it if desired.
4. **Visitor cookie**: `mfc-settings` can stay; an older frontend ignores it.

## Complexity Tracking

No constitution violations to justify.
