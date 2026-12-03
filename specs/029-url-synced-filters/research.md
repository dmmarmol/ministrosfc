# Research: URL-Synced Filters

All unknowns from the Technical Context are resolved below. Findings come from reading the current code on branch `feat/024-url-synced-filters`.

## R1. How should filter state live?

- **Decision**: the URL is the only store. `useUrlFilter` exposes a writable `computed` (getter reads the validated query value, setter writes it).
- **Rationale**: Constitution Principle VI says local refs must not duplicate URL-persisted filter values. Today `admin/games/index.vue` seeds `ref`s from the URL once and never writes back, and `pending-approvals.vue` mirrors in both directions with a watcher. Both are the drift risk this removes.
- **Alternatives**: keep refs and add a two-way watcher (rejected: violates Principle VI, race-prone); Pinia store per page (rejected: not shareable by link, extra state).

## R2. How do we write without breaking the constitution?

- **Decision**: extend `useQueryParams` with `set(key, value, { replace })` and `setMany(patch, { replace })`; `useUrlFilter` calls only these.
- **Rationale**: `set` always uses `router.push`, so typing creates one history entry per keystroke, which FR-005 forbids. Only `useQueryParams` may call the router (Principle VI), so the option belongs there. `setMany` avoids two navigations when a filter change also resets `page`. Principle VI lists three methods; a MINOR amendment records the additions.
- **Alternatives**: call `router.replace` inside `useUrlFilter` (rejected: constitution violation); never use replace (rejected: history spam).

## R3. First-render population and SSR

- **Decision**: getters read `useRoute().query` through `useQueryParams().get`, which behaves identically on server and client. Pages pass the filter computeds to `useAsyncData` so the server fetch already uses them.
- **Rationale**: roster and admin lists fetch on the server today with `ref` values; initialising from the route makes the first server render filtered. Statistics pages use `server: false` plus `pending` (spec 023 deferred item), which already shows a loading state rather than unfiltered data, so SC-002 holds there.
- **Alternatives**: client-only hydration of filters after mount (rejected: flash of unfiltered content).

## R4. Id filters whose options load asynchronously (rival, tournament, player)

- **Decision**: the getter returns the raw URL value; a `validateAgainst(options)` step runs when options become available and, if the id is absent, replaces the URL value with the default. Until then the control shows the raw value (the select simply has no matching label).
- **Rationale**: discarding the id before options arrive would drop valid links (spec edge case). Rival options come from `/opponent-teams` which both schedule and admin games already await.
- **Alternatives**: block render until options load (rejected: delays the whole page for a cosmetic cleanup).

## R5. Param naming and compatibility

- **Decision**: param name equals the control id (user requirement). Existing names are kept: no link using them breaks (FR-012). The control's DOM `id` and the param name are the same string, enforced by the helper that renders the id.
- **Rationale**: the user asked for field id as query name; where a page already ships different names, keeping them is the only option that does not break shared URLs. Admin games already uses `status`, `result`, `opponentTeamId`; stats pages use the `StatsFilters` keys.
- **Alternatives**: rename everything and redirect old params (rejected: extra surface for no user value).

## R6. Table sorting (User Story 4, P3)

- **Decision**: investigate during implementation; map `columnSorting` to `sort`/`order` only if the Nuxt UI table sorting state can be controlled from outside without wrappers. Otherwise defer and document in spec 029's delivery status.
- **Rationale**: the three admin pages hold sorting in a local `columnSorting` ref and client-sort their rows. It is a view setting, lowest value of the stories.
- **Alternatives**: implement now with custom headers (rejected: scope creep).

## R7. Auth and shared admin links

- **Decision**: no code change. `middleware/auth.ts` sends signed-out visitors to `/login?redirect=<encodeURIComponent(fullPath)>`, `login.vue` replays it (also through onboarding), and `resolveReturnUrl` accepts same-origin paths including the query string. Add a regression test with filter params.
- **Rationale**: confirmed by reading `src/middleware/auth.ts:44-58`, `src/pages/login.vue` and `src/utils/returnUrl.ts`. The Google OAuth callback path should be checked in the test (it reads `redirect` separately).
- **Alternatives**: store the return URL in a cookie (rejected: unneeded).

## R8. Debounce and history

- **Decision**: text filters debounce 300 ms and write with `replace`; selects, toggles and tabs write immediately with `push`. Clearing text removes the key.
- **Rationale**: matches FR-005 and SC-006 (a 10-character search adds at most one history entry; with `replace` it adds none, and the first change from empty may push once if desired). Existing client-side search on admin players needs no debounce for filtering, only for URL writes.
- **Alternatives**: `push` for first keystroke then `replace` (kept as an option flag on `useUrlFilter`, default off).

## R9. Roster behaviour that must survive

- **Decision**: keep `resolveRosterStatus(search, status)`: searching looks across every status. The URL stores the user's explicit `statusFilter`; the derived effective status is not written back.
- **Rationale**: writing the derived status would pollute the URL and change the dropdown while typing. The effective status is computed from the two URL values.
- **Alternatives**: keep the current watcher that mutates `statusFilter` (rejected: it would write to the URL as a side effect).

## R10. Testing approach

- **Decision**: unit tests with a real `vue-router` memory history (not mocks) for `useQueryParams` and `useUrlFilter`; component tests per migrated page with an initial route containing params; two Playwright specs (public roster, admin players with the localStorage fake-auth recipe) using the `channel: 'chrome'` workaround noted in the project memory.
- **Rationale**: the behaviour under test is router interaction; mocking the router would test nothing. Matches `tests/setup.ts`, which already stubs `useI18n` against `es.json`.
- **Alternatives**: e2e only (rejected: slow, violates TDD gates).
