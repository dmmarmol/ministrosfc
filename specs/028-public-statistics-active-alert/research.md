# Research: Public Statistics (Feature Flag) & Active-Player Explainer

_Revised 2026-12-02 (second pass): flag default on, dismissible notice with a typed settings cookie, documentation tasks._

## R1 — Expose settings to visitors: `/public` suffix or the same resource?
- **Decision**: Keep a single `GET /api/v1/settings`. Admins receive every setting; everyone else (anonymous or signed-in non-admin) receives only settings marked `public` in the registry, in the same `AppSettingDTO` shape.
- **Rationale**: One resource, one representation shape; visibility is a property of each setting, not a second URL. `/public` would duplicate the collection and invite a third variant later. Safe because the filter is a registry whitelist and the endpoint stays read-only.
- **Caveats handled**: the same URL now varies by caller, so responses set `Vary: Authorization` and use `private` caching when an `Authorization` header is present; anonymous responses are `public, max-age=60`.
- **Alternatives**: `GET /settings/public` (rejected by direction); opening `GET /settings` fully (leaks admin-only settings); per-endpoint embedding (couples unrelated payloads).

## R2 — Notice component
- **Decision**: One component, `UiPlayerActiveRuleNotice`, with a `UAlert` (`variant="soft" color="info"`) inside, the Spanish text passed in from `t()`, and `close` enabled. No generic wrapper, no relation to the feature flag (it also shows on the roster, which is public in both flag states).
- **Verified**: `@nuxt/ui` 4.7.1 `Alert` has `close` (boolean or button props) and emits `update:open` on click; it does not hide itself, so the parent hides it with `v-if`. The close button label comes from the Nuxt UI locale (`UApp :locale="es"` is already set), so its accessible name is Spanish.
- **Rationale**: A wrapper would only forward two props to `UAlert`, adding a file but no behavior. Reuse comes from the zero-prop feature component.
- **Alternatives**: wrapper `UiSheetNotice` (dropped, no value); inline `UAlert` per page (wording drift); `localStorage` (no SSR access, causes a flash of the notice, and the user asked for a cookie).

## R3 — Boolean settings in the registry
- **Findings**: `AppSetting.value` is `Json`, so booleans store without migration. The registry, `AppSettingDTO`, `settingValueSchema` and `SETTING_INVALID_MESSAGES` are integer-only; `SettingsService.update` triggers a recalculation only for the minimum-games key.
- **Decision**: turn definitions into a discriminated union (`type: "integer" | "boolean"`); `boolean` has `default: boolean`. Add `section: SettingSection` and `public: boolean` to every definition. Validation: `z.boolean()` with a Spanish message. `UpdateAppSettingResponse.value` becomes `number | boolean`.
- **Flag**: `AppSettingKey.FEATURE_STATISTICS_PUBLIC = "features.statisticsPublic"`, default **`true`**, section `FEATURE_FLAGS`, public `true`.
- **Default on, consequences**: no stored row is needed; "no row" and "row = true" are the same state, and only an explicit `false` row restricts statistics. Existing environments become public on deploy. Tests cover default-on, explicit-off and explicit-on for every gated route. Min-games: section `PLAYERS`, public `true`.
- **Alternatives**: separate `FeatureFlag` table (second mechanism, more code); env variable (needs a deploy, rejected by the spec).

- **Audit result (T003, 2026-12-02)**: `TeamStatPeriodDTO`, `TeamSummaryHeaderDTO`, `PlayerRivalPeriodDTO` and `PlayerRivalMatchDTO` (`packages/shared/src/types/statistics.ts`) carry only aggregates, game dates, scores, slugs, tournament and playground names, rival ids and names, and public player ids and names (`topScorer`). The queries in `packages/cms/src/models/Statistics.ts` use `select` on game, rival, tournament and player name fields; none reads `email`, `phone`, `userId` or any `user` relation. Nothing needs stripping; all six endpoints are safe to open.
- **Missed gate found while implementing**: `pages/players/[id].vue` showed the per-rival block (`/players/:id/rivals`) only to signed-in users; it now follows `useStatisticsAccess` too.

## R4 — Server-side enforcement
- **Findings**: six statistics GETs use `authenticate` with `private` cache: `/team/summary`, `/team/by-year`, `/team/by-tournament`, `/team/by-rival`, `/team/rivals/:rivalId`, `/players/:id/rivals`. Others are already public. All statistics routes are GET; none mutate.
- **Decision**: new middleware `requireAuthUnlessFeature(key)` reads the flag through `SettingsService` (stored value or registry default), then delegates to `optionalAuthenticate` (on) or `authenticate` (off). Only those six routes use it. Cache header chosen from the same value. No route outside `statistics.ts` is touched; nothing that mutates data is made public (FR-007).
- **Audit task**: check the six DTOs for private fields (email, user id, contact data) before shipping; strip anything found.
- **Alternatives**: always-public routes with frontend-only gating (data leaks when flag is off, rejected); duplicating public and private routes.

## R5 — Frontend gating
- **Findings**: `middleware/auth.ts` is client-only and keys off `requiresAuth`; four pages use `layout: "statistics-private"` + `requiresAuth`; `StatisticsSubNav`, `statistics/index.vue`, `top-scorers.vue`, `layouts/sheet.vue` branch on `isAuthenticated`. `statistics-private.vue` is identical to `statistics.vue`. (Findings recorded before the change; the layout has since been removed.)
- **Decision**: new page meta `publicWhenFlag`; middleware awaits the shared settings fetch (one `useAsyncData`/`useState` key) and lets the visitor through when the flag is on; failure → registry default (on) so pages render; the API remains the authority and answers 401 when an admin turned the flag off, so a stale or failed client read can never expose data. `useStatisticsAccess()` replaces the inline `isAuthenticated` checks. Delete `statistics-private.vue`. Remove login-prompt strings only when no code uses them (flag-off view still shows them on the overview, so they likely stay).
- **Rival detail**: `pages/statistics/rivals/[id].vue` is `public: true` today although its data endpoint (`/team/rivals/:rivalId`) requires a token. Decision: treat it like its siblings (`requiresAuth` + `publicWhenFlag`), so with the flag off a visitor is redirected to login instead of seeing a page whose request returns 401.
- **SSR note**: the guard stays client-side like today; with the flag off the API still returns 401 to anonymous callers, so nothing leaks from SSR.

## R6 — Notice placement
- **Lists with an active/inactive filter on public pages**: roster status select, statistics players, top scorers. Admin players list excluded. Task: grep for other public status filters.
- The notice shows regardless of the flag, wherever the status control is rendered, until the visitor dismisses it.

- **Audit result (T002, 2026-12-02)**: the public lists with an active/inactive filter are `pages/roster.vue` (via `RosterFilters.vue`), `pages/statistics/players/index.vue` and `pages/statistics/top-scorers.vue` (status filter shown only while full statistics are available). `components/pages/statistics/StatsFilters/PlayerStatusSelect.vue` is unused by public pages. Admin lists are excluded.

## R7 — Text and i18n
- `playerActiveRule.message` = `Los jugadores activos son aquellos que han jugado al menos {min} de los últimos {window} partidos`. `window` comes from `PLAYER_STATUS_WINDOW_GAMES`. New admin strings live under `adminSettings.*` (sections: "Jugadores", "Feature flags"; toggle "Hacer públicas las estadísticas"), following the existing settings page; `i18n-keys.test.ts` covers them.

## R8 — Typed settings cookie (`useSettingsCookies`)
- **Decision**: one cookie, `mfc-settings`, holding a JSON object. Frontend-only files: `src/utils/settingsCookie.ts` (pure: `SettingsCookieKey` enum, `SettingsCookieValues` interface, per-key type-guard validators, `parseSettingsCookie(raw)`, `serializeSettingsCookie(values)`) and `src/composables/useSettingsCookies.ts`.
- **API**: `get<K extends SettingsCookieKey>(key: K): SettingsCookieValues[K] | undefined`, `set<K>(key: K, value: SettingsCookieValues[K]): boolean`, `remove(key): void`. Compile time: wrong keys and wrong value types do not type-check. Run time: `set` validates with the key's guard and returns `false` without writing on mismatch; it never throws.
- **First entry**: `SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED` → `boolean`.
- **Mechanics**: Nuxt `useCookie<string | null>` with identity string encode/decode (`encodeURIComponent` / `decodeURIComponent`, so Nuxt's automatic JSON handling does not bypass our parsing). The composable parses the string into the typed object, merges, then stringifies before saving; `remove` deletes the key and clears the cookie when the object is empty. State lives in `useState("settings-cookie")` so all components share one reactive copy and the SSR render, which reads the request cookie, already knows the dismissed state (no flash, FR-020).
- **Defensive reads**: invalid JSON, non-object JSON, unknown keys and wrong value types are dropped; the cookie is rebuilt on the next write. Writes never erase other valid keys.
- **Blocked/failed cookies**: the in-memory state still updates for the page view (spec scenario 8).
- **Attributes**: path `/`, `SameSite=Lax`, `Secure` over HTTPS, 1 year, readable by JS (the client writes it). Functional preference cookie, no tracking, no consent banner needed.
- **Alternatives**: `useCookie` per preference (many cookies); `useCookie<SettingsCookieValues>` with automatic JSON (hides parsing/validation, no run-time guard); Zod (not a frontend dependency, avoided); `localStorage` (no SSR, flash).

## R9 — Documentation for future agents and skills
- **Findings**: agent-facing guidance lives in `AGENTS.md`, `.claude/rules/*` (`cms-backend.md`, `frontend-shared-contracts.md`), `.claude/skills/web-coder/SKILL.md` and `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md`; `docs/guides/` holds human guides. The overview currently says `GET /settings` is Admin only, which this feature makes wrong.
- **Decision**: add `docs/guides/FEATURE_FLAGS.md` (concept, registry fields, visibility, default semantics, the CMS guard and the frontend `publicWhenFlag` + `useStatisticsAccess` path, add-a-flag checklist, test matrix, rules such as "a flag may only open read-only routes") and `docs/guides/SETTINGS_COOKIE.md` (when to use it, how to add a key, validators, SSR behavior). Update `AGENTS.md` (decision bullet + Frontend rule + pointer), both rules files, the `web-coder` skill pointer and the CMS overview.
- **Rationale**: one guide per mechanism, short pointers everywhere else so there is a single source of truth and agents find it from the files they already read.
