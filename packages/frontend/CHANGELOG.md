# Changelog — @ministrosfc/frontend

All notable changes to this package will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/).

For project-level release notes covering all packages, see the root [CHANGELOG.md](../../CHANGELOG.md).

---

## [Unreleased]

### Added

- Admin player edit (spec 039): `PlayerGamesPanel` (white box), `PlayerGamesFilters` ("Cantidad" and order), `PlayerGameRow` (game link, `UiPositionSelect`, four stat inputs) and `usePlayerGames` (list from `GET /players/:id/games`, `limit` and `sort` in the URL, pending edits kept apart from the fetched rows and sent as one `games` field). `UiLimitSelect` (`ui/LimitSelect.vue`) is the "Cantidad" select shared with the schedule filters.
- `PlayerForm` takes `formId` and `hideSubmit`; the edit page uses `GameFormHeader` for Cancelar and Guardá los cambios and saves the player and the games with one request. Editors see the player fields read-only and can only save the games.

- Installable app and offline support (spec 038): `@vite-pwa/nuxt` 2.0.5, web app manifest and icon set, `service-worker/` (rules, handlers, generated offline page), `usePwaInstall()` with `plugins/pwa.client.ts`, `UiInstallBanner` on the home page (15-day cooldown in the `mfc-settings` cookie, new key `installBannerDismissedAt`), `UiOfflineNotice` and `useOnlineStatus()`; `usePublicSettings()` asks the worker to forget stored statistics when they stop being public; `webmanifest` exempt from rate limiting and the robots tag; `npm run test:e2e:pwa`.

- `seo-rules.ts`, `server/utils/robots-tag.ts` and `useRobotsMeta()`: default-closed indexing (`X-Robots-Tag` on every response plus the robots meta tag), allowlist `/schedule` and `/tournaments`; `bot-protection` middleware now sets the header in production too (spec 037).
- `UiShareButton` and `useSharePage()` (native share, clipboard fallback with toast), placed on `players/[id]` and in `StatisticsSubNav`; `useStatisticsAccess()` also returns `statisticsPublic`.
- `UiPageLoadingBar` (in the sheet and admin layouts, under the header) and `usePageNavigationLoading()` (registered in `app.vue`, state shared through `usePageLoadingFlag()`) (spec 037).

- Schedule filters (spec 030): `ScheduleFilters` (Rival, Cantidad and Año bar), the reusable `UiYearSelect` (`ui/YearSelect.vue`) and `useGameYears()` (years of every game from `GET /games/years`). The count is the URL param `limit` (25, 50 default, 100, `ALL` for Todos, which sends no `limit`) and the year is `year`; `ScheduleSections` hides the "limit reached" note when there is no cap.

- Admin game form: `useGameLineup` stages the picked players (position, stats) until the game is saved; `GameFormHeader` (title row with Cancelar and the save button at the far right), `GameScoreFields` (Ministros and rival goals, any role that can edit games) and `gameScoreText` (score shown with "–" for a side without score, also on a not-yet-completed game).
- Home page photo backdrop: from 768px up, the club photo (`assets/images/home-hero.webp`, "Ministros FC bajo las luces", supplied by the club) sits full-width behind the next-game ticket, or behind "Sin partido programado" when there is no game, with white text in both color modes (`--sheet-photo-ink`). Mobile keeps the plain layout and never downloads the image; the sections below are unchanged.
- "Feature flags" section and toggle in `/admin/settings` (`SettingBooleanField`); settings grouped by section.
- `UiPlayerActiveRuleNotice`: dismissible soft/info `UAlert` above the roster, statistics players and top-scorers lists, text from the admin minimum-games setting.
- `useSettingsCookies()` (`get`, `set`, `remove`) over the typed `mfc-settings` JSON cookie (`utils/settingsCookie.ts`); `usePublicSettings()` and `useStatisticsAccess()`; page meta `publicWhenFlag`.

### Changed

- Unsaved changes guard (`useDirtyTracker`, `useUnsavedChangesGuard`, `UiUnsavedChangesModal`): leaving the admin player edit page, the game edit page or the game creation page with unsaved changes asks for confirmation (modal for in-app navigation, the browser prompt when closing the tab). Reusable for other admin forms; see `docs/guides/UNSAVED_CHANGES.md`.
- `UiStatField` (`ui/StatField.vue`): a number shown as plain text that becomes a bordered input when clicked (Enter stores; Escape or leaving the input drops it). At rest it has no border; the border shows on hover and focus, like `UiPlayerSelect`. The game form participants table and the admin player games table both use it, replacing `cellClickeableInput`, so editing works the same in both. The admin player games list is now a table with the game form's icon headers (⚽ Gol, 🎯 Asist., 🟨, 🟥); both tables read the four stats from one definition (`utils/participantStats.ts`).
- `UiPositionSelect` has a `borderless` prop (no border or chevron until hovered, focused or open, via `utils/borderlessSelectUi.ts`, shared with `UiPlayerSelect`); both participants tables use it.
- `UiPlayerSelect` has a `borderless` prop (no border or chevron until hovered, focused or open); only the game form "Anotar jugador" uses it, "Invitado por" stays a normal input.
- Player names: `utils/playerName.ts` (`formatPlayerDisplayName`, `rankedPlayerLabels`, `playerNameValue`). The home lineup reads `Nombre "Apodo" Apellido`; the ranked lists (top scorers, tournament scorers) and the roster `PlayerFicha` show the first name in place of a missing last name, with the nickname next to the position; a blank or "-" name field counts as missing.
- Roster cards fill their grid cell and keep the Position + Nickname row at the bottom of the card.
- Creating or editing a game sends the game, the full lineup and the scores in one request; the create-team detour keeps the staged lineup and goals; the remove-player confirmation modal and its store state were removed (removal is local and reversible until save).
- `validateGameLineup` (from `@ministrosfc/shared`) blocks saving a lineup above the cap or with player goals that do not fit the Ministros goals.
- `NuxtLink` now prefetches a page's payload only on hover or focus (`experimental.defaults.nuxtLink.prefetchOn`), not for every link that scrolls into view, so the roster no longer fires a `_payload.json` request per visible player card.
- Statistics pages (players, rivals and rival detail, years, tournaments) are public while "Hacer públicas las estadísticas" is on; the sub-navigation, overview header, top-scorers filters, player rival block and main-nav link follow it. The `statistics-private` layout was removed.

### Fixed

- Admin players list showed "No se encontraron jugadores." after a direct load or refresh: it asked for `extend`, which needs the sign-in token that the server render does not have. It now makes one public request for every player (`status=ALL`, no `extend`), resolves "Invitado por" from the same list and applies the status filter in the page, so it renders on the server again and changing the status needs no request. The player games list on the edit page is private and loads in the browser.
- Admin players list: the status filter always sends `status`, so "Todos los estados" (`ALL`) lists inactive players too instead of the CMS default (active only).
- `/statistics/top-scorers`: choosing "Todos" in the player-status filter kept the status (`ALL`) instead of a second request resetting it to "Activos"; the page now binds to the URL filter directly.
- Picking a player on `admin/games/create` did nothing because there is no game yet; the pick now adds a row, and a failed save keeps everything that was picked (the edit form no longer unmounts while saving).
- Signed-out visitors can open the detail page of any player, active or inactive; the page no longer redirects them to `/roster`. The roster and its filters are unchanged.
- Opening a player URL directly (new tab, pasted link) no longer shows "Jugador no encontrado": the player and stats composables now await their data during SSR, failed or missing loads answer 503/404 so the public page cache never stores them, the browser retries after hydrating, and the inactive-player redirect for signed-out visitors runs on the client instead of during SSR.
- Sharing a player link (WhatsApp, etc.) now shows the player's name, position, jersey number, stats and photo through Open Graph / Twitter meta tags and a canonical URL (`runtimeConfig.public.appUrl`, from `NUXT_PUBLIC_APP_URL`).
- The "Invitado por" field of the player form (create and edit) listed no players; it now uses the shared player dropdown with every player and their status, hides the player being edited, and can be cleared (spec 027).

### Added

- `UiSpinner` loading spinner (`sheet-spinner` in `sheet.css`, sheet tokens, slower under reduced motion). The loading tone of `UiSheetMessage` now shows it, which covers every public page that loads data (home, roster, schedule, tournaments, statistics, player, rival, profile); the game page, `PageLoading` and the pending-approvals page use it too.

### Changed

- `UiPlayerSelect` loads its own players when no list is passed and accepts `excludeIds`; the game page no longer fetches players itself.

---

## [0.21.2] - 2026-12-01

### Summary

Part of the 0.21.2 release (spec 027). See the root [CHANGELOG.md](../../CHANGELOG.md) for the full picture.

### Fixed

- Admin game page: the "Anotar jugador" dropdown listed only active players; it now lists every player not yet in the game, with no cap on the number of players.
- Position labels (the dark block with the colored edge) were drawn as plain text inside select menus; they now render correctly in every option and in the closed field.
- The position select on each participant row fills its column.
- Select menus for players and positions use the site typography, and their content is vertically centered.

### Added

- The player dropdown shows each player's status badge (Activo / Inactivo) at the far right of the name, with search and loading, empty and error states.

---

## [0.21.0] - 2026-12-01

### Summary

Part of the 0.21.0 release (automatic player status). See the root [CHANGELOG.md](../../CHANGELOG.md) for the full picture.

### Added

- Admin player status control with Activo, Inactivo and Auto (`PlayerStatusSelectionSelect`), including the resulting status badge while Auto is selected; `usePlayers().updatePlayerStatusSelection` and the mappers in `utils/player-status.ts` are the one place the payload is built.
- Admin settings page `/admin/settings` (Admin only) with `SettingsList`, `SettingNumberField` and `useAppSettings`, plus the "Configuración" sidebar link for Admin.

### Changed

- The admin player form sends `statusMode` (and `status` only when pinned); the edit page passes the current mode so editing other fields never changes it.
- The quick Activar/Desactivar toggle in the admin player list goes through the composable.

---

## [0.20.1] - 2026-12-01

### Summary

Part of the 0.20.1 release (CSV import keep-alive and log redaction). Version bump only; see the root changelog for the full release.

---

## [0.20.0] - 2026-12-01

### Summary

Part of the 0.20.0 release (club logo, favicon and ticket watermark). See the root changelog for the full release.

### Changed

- Club crest: the black circle with a white "M" placeholder is replaced by the real club logo image (`public/images/ministrosfc_logo.jpeg`) in the header and the match ticket.

### Added

- Home match ticket: a faded watermark of the club logo, centered on the right edge so only its left half shows.
- Favicon: the browser tab icon is `public/favicon.jpeg`, a separate copy of the club logo that can be replaced without touching the crest image.

---

## [0.19.0] - 2026-12-01

### Summary

Part of the 0.19.0 release (per-game positions, spec 026). See the root changelog for the full release.

### Added

- Player page: grouped positions played (expandable to each position) and the goalkeeper record.
- Admin game page: editable position per participant and an optional position when adding a player.

### Changed

- Roster, ficha and game participant lists show the current or per-game position; wing-backs are listed under Mediocampo.

---

## [0.18.0] - 2026-11-30

### Summary

Minor release: the home page shows the next game as a tilted match ticket stacked over a second ticket, and the club crest becomes a single shared component. See the root changelog for the full release.

---

## [0.17.0] - 2026-11-28

### Summary

Minor release implementing spec 024: filters live in the URL on the public and admin list pages. See the root changelog for the full release.

### Added

- Filters on every list page now live in the URL, so a filtered view can be shared and survives a reload: roster (`search`, `positionFilter`, `statusFilter`), schedule (`view`, `opponentFilter`), tournaments (`formatFilter`), admin players, admin games, admin pending approvals and the admin tournaments column sort (`sort`, `order`). Choosing a filter's "all" option removes its param, and invalid values fall back to the default.
- The roster status dropdown is now open to signed-out visitors (default Activos; signed-in users default to Todos).

### Changed

- Statistics, player-year, admin games and pending-approvals filters use one shared mechanism (`useUrlFilter`, `useUrlFilters`, `useUrlSort` on top of `useQueryParams`); existing shared links keep working. Admin games now writes changes back to the URL, and pending approvals searches as you type.
- Constitution amended to v1.12.0 (URL query management).

---

## [0.16.0] - 2026-11-25

### Summary

Minor release implementing spec 023: the sheet redesign of the public site, dark theme, Spanish i18n and tournament records. See the root changelog for the full release.

### Added

- `TournamentLine` shows the Ministros FC record ("1 G · 2 E · 3 P") with a screen-reader label; nothing is shown before a game is played.
- `@nuxtjs/i18n` with a single Spanish locale (`i18n/locales/es.json`); every public-site string, the shared select/modal components and the composable error messages now go through `t()`. A unit test fails when the source asks for a key the messages do not define.
- Shared sheet building blocks under `components/ui/Sheet/` (`Title`, `Heading`, `Band`, `Totals`, `Message`) and `TournamentLine`, replacing markup that was copied across pages.
- The sheet palette as Tailwind colors (`bg-sheet-paper`, `text-sheet-win`, `fill-sheet-pitch`, ...) and `useSheetColors` for drawings that cannot take classes (jersey images).

### Changed

- The signup lineup field, jersey images, position numbers and signup status colors use sheet tokens, so they follow the dark mode; no hard-coded colors remain outside the token files (the Google logo keeps its brand colors).
- The public navigation fits at 320px without scrolling sideways.
- Public back links use `UiBackButton`.

### Fixed

- The top-scorers page derives its loading state from the fetch status, so the server and client render the same state (no hydration mismatch).
- Public end-to-end specs: the navigation spec targets the "Principal" navigation, and the player year-filter specs wait for hydration and use a year the player has.

### Removed

- Unused old-look components: `TournamentCard`, `GameCard`, `GameHeader`, `GameMetadataRow`, `GamePublicHeader`, `GameParticipantsTable`, `GameSignUpButton`, `PlayerCard`, `PlayerHeader`, `StatsFocusSelector`, `Accordion`, `SignupGuestForm`, `common/Header`, `common/Footer`, `common/Navigation` and the `default` layout (the logout page now uses the sheet layout).

---

## [0.15.0] — 2026-11-23

### Summary

Minor release for the first production launch: cached public pages, crawler controls and capability-driven photo upload. See the root changelog for the full release.

### Changed

- The admin player form shows the photo input only when the API reports photo uploads enabled.
- Nuxt UI built-in texts, such as empty tables, use the Spanish locale.
- `robots.txt` depends on the environment (production allows public routes, other environments disallow everything).

### Added

- Public pages are cached for 5 minutes (stale-while-revalidate) in production builds; private routes are never cached.
- Server middleware: `X-Robots-Tag: noindex` outside production, a deny-list for abusive crawlers and a per-IP rate limit.
- `useCmsCapabilities` composable and per-environment Fly config files.

### Fixed

- The container image no longer copies `.env*` files.

## [0.13.0] - 2026-11-23

### Summary

Minor release with the user-facing spec 021 fixes: game save and returnUrl navigation, roster and dashboard updates, and a legible dark mode with a toggle.

### Changed

- Saving a game returns to a validated internal `returnUrl` (or `/admin/games`) and the games list refetches fresh data; admin back actions use `BackButton`.
- Roster search covers all registered players and shows status labels for "Todos".
- Dashboard recent games use a `UTable` with an edit action to `/admin/games/:id`.
- Dark mode is legible across public and admin pages and keeps the brand blue.

### Added

- Icon-only `ColorModeToggle` in the public nav and admin header.
- Game draft restore when creating an opponent team from the game form.
- `BackButton`, `returnUrl` resolver and `usePlayers` composable.

### Fixed

- Team, playground and tournament forms reloaded the page before the returnUrl redirect ran.
- The game form listed only the first 20 opponent teams.
- The dashboard recent-games table crashed when the API returned no participants.
- Home hero overflowed horizontally at 320px.

### Removed

- "Temporada" from competition type options and labels.

## [0.12.0] — 2026-05-03

### Added

- **Nuxt UI / Tailwind v4 upgrade**: Upgraded to Nuxt 4.4.2, @nuxt/ui 4.7.1, Tailwind CSS v4.2.4. New `src/assets/theme.css` design-token system using `@theme` block + `:root` / `[data-theme="dark"]` CSS variable pattern. `app.config.ts` extended with full `UButton` compound-variant configuration.
- `UiPositionSelect` component with `includeAll` prop (wraps `@ministrosfc/shared` `Position` enum; `includeAll=false` prevents `ALL` from being submitted in forms).
- `UiPlayerStatusSelect` reusable player-status dropdown component.
- `PlayerForm` shared form component for both create-player and edit-player pages; accepts `initialData?: Partial<PlayerFormData>` and `submitLabel` prop; exposes `#buttons` slot for page-specific actions.
- `LoadingOverlay` component (white/70% overlay).
- `UButton` reusable UI component aligned with @nuxt/ui 4 `UButton` API.
- `/admin/users/pending-approvals` page with `PendingApprovalQueue` table, `PendingApprovalReviewPanel` (ranked orphan-player suggestions + manual search + approve/deny/merge actions), all URL filter state via `useQueryParams`.
- `UserEditorPanel` component for post-approval merge from `/admin/users/[userId]` edition screen.
- `PendingApprovalBanner` component displayed after registration while account is under review.
- Activation status badge in admin user list.
- Custom ESLint rule restricting admin composable imports to admin-scope files only.

### Changed

- Auth store now handles `PENDING_APPROVAL` login response: shows pending banner instead of redirecting to onboarding.
- `pages/register.vue` shows `PendingApprovalBanner` on successful registration instead of redirecting.
- Admin player pages (`create.vue`, `[id]/edit.vue`) refactored to use shared `PlayerForm` component.
- Admin composables extracted to dedicated files with explicit `useQueryParams` imports.

### Fixed

- All admin pages now include `pageTitle` in `definePageMeta` (previously missing on several routes).

### Changed

- Production runtime configuration now honors deploy-provided `PORT` / `HOST` and Nitro equivalents while preserving the existing local `NUXT_PORT` / `NUXT_HOST` workflow.
- Fly.io frontend runtime was normalized around port `3000` for container startup, internal service routing, and health checks.

### Fixed

- Deployed Nuxt instances now boot with the same host/port contract expected by Fly.io, reducing environment-specific startup mismatches between local and hosted runs.

## [0.10.0] — 2026-04-21

### Added

- `/statistics` route with persistent side-nav (`statistics` Nuxt layout): two public links ("General", "Goleadores") always visible; four auth-gated links ("Por año", "Por torneo", "Por rival", "Por jugador") shown only when authenticated.
- `/statistics/top-scorers`: publicly accessible all-time top-scorers table with `playerStatus` filter and `goalRate` column.
- `/statistics`: authenticated team-summary dashboard with `StatsHeader` (10 all-time records); anonymous users see a login prompt.
- Private sub-pages: `/statistics/years`, `/statistics/tournaments`, `/statistics/rivals`, `/statistics/rivals/:rivalId`, `/statistics/players` — all require authentication.
- `StatsHeader.vue`: renders all 10 all-time records (rival most played/won/lost/drawn, best victory, worst defeat, top scorer, all-time totals).
- `StatsFilters.vue`: self-loads option lists via `useStatisticsAvailableYears`, `useStatisticsAvailableTournaments`, `useStatisticsAvailableRivals`, `useStatisticsAvailablePlayers` composables; `mode` prop controls which controls are shown.
- `StatsFocusSelector.vue`, `UiStatsTable.vue`, `StatsTableByYear.vue`, `StatsTableByTournament.vue`, `StatsTableByRival.vue`, `StatsTableByPlayer.vue` components.
- `useStatsFilters.ts` composable: reactive filter state backed by URL query params; `setFilter` updates URL without a full page reload; restores state on mount from `useRoute().query`.
- `useQueryParams.ts` composable: single mutation point for URL query params — exposes `get`, `set`, `remove`.
- Player public profile (`/players/:id`) extended with career stats (wins, losses, draws, win rate) and a year filter — publicly visible without authentication.
- Main nav "Estadísticas" link: routes authenticated users to `/statistics`, anonymous users to `/statistics/top-scorers`.
- `PlayerHeader.vue`, `CareerStats.vue`, `StatsByRival.vue` components extracted from player detail page.
- `PlayerCard.vue` updated with position label (`UiPositionLabel`) and jersey badge.

### Changed

- Statistics route prefix renamed: `/stats/*` → `/statistics/*` entirely. Requests to `/stats/*` return 404.
- `winRate` rendered as percentage float (`.toFixed(1)%`); no `* 100` multiplication.
- `*Filter.vue` sub-components renamed to `*Select.vue` (e.g. `PlayerFilter.vue` → `PlayerSelect.vue`).

### Tests

- `useStatsFilters.spec.ts`, `StatsHeader.spec.ts`, `StatsFilters.spec.ts`, stats table component specs.
- Frontend E2E: `player-public-stats.spec.ts` (anonymous access, year filter URL update, shared URL restore).

---

## [0.9.0] — 2026-04-16

### Added

- `UserRoleManager.vue`: role `<select>` per user row, `ConfirmationModal` gate before every change, self-row disabled.
- `BackButton.vue` reusable component; back-navigation added to `/login` (→ `/`) and `/auth/onboarding` (→ `/login?redirect=…` with open-redirect prevention).
- `isUserSignedUp` computed exported from `useGameSignup` composable.
- `useGameBySlug(slug)` composable: consolidates slug resolution + game + participants fetch into a single `useAsyncData` call.

### Changed

- Game detail pages (`games/[slug]/index.vue`, `signup.vue`): replaced ad-hoc `useAsyncData` chains with `useGameBySlug`.
- Auth store migrated to `useRuntime` composable pattern.

### Fixed

- Nuxt composable context loss: `useGameBySlug` is synchronous (single `useAsyncData` handler) to avoid "called outside of Vue setup" warnings caused by `async` composables losing the Nuxt instance after `await`.

### Tests

- 79 unit tests across 14 files including 33 for `UserRoleManager` and 13 for auth back-button navigation.

---

## [0.8.1] — 2026-04-13

### Added

- Reusable `ConfirmationModal` based on `@nuxt/ui`; applied to sensitive admin actions.

### Changed

- Admin confirmation modal copy standardised to Spanish across all admin flows; focus-return behavior preserved from invoking controls.

### Fixed

- Players API filtering/sorting: `status=ALL` now returns combined results with deterministic ordering (status first, then position group).
- Game edit payload: date/time submission now sends ISO 8601 with timezone offset, resolving PATCH validation errors.

---

## [0.8.0] — 2026-04-13

### Added

- Public game detail and signup: unified "Confirmados (X/Y)" header with "Equipo completo" state indicator when capacity is reached.
- `/admin/games/create`: `maxPlayers` initialised with `DEFAULT_MAX_PLAYERS`; preserves clear-to-null behavior for unlimited games.
- Reusable position label and number presentation components (`UiPositionLabel`).

### Changed

- `SignupAddPlayer`, signup header/table, and related pages updated for improved roster clarity and invitation flow behavior.
- Add-player button rendered as `disabled` instead of hidden when the game is full.

### Fixed

- Onboarding, auth, jersey rendering, signup table, middleware, and regression tests aligned with current runtime behavior.

---

## [0.7.1] — 2026-04-09

### Added

- `DropdownAddMore.vue`: generic reusable dropdown wrapping `vue-select@beta` with `inline-create` scoped slot; supports option selection, inline entry creation, loading/empty/error states, and searchable filtering.
- `PlaygroundSelect.vue` refactored as a thin adapter over `DropdownAddMore`; public API unchanged.
- CSS theme overrides for vue-select via CSS custom properties to match the Tailwind design system.
- 24 unit tests for `DropdownAddMore`; 6 unit tests for `PlaygroundSelect` adapter.

### Fixed

- `ProfileEditForm.test.ts`: functional stubs for `JerseyNumberInput` and `AddressAutocompleteInput` to prevent timer leaks and `useRuntimeConfig` errors.

---

## [0.7.0] — 2026-04-07

### Added

- `/admin/playgrounds`: split-panel layout — 4-col table + 8-col interactive Leaflet.js / OpenStreetMap map. Clicking a table row centres the map; clicking a pin highlights the row.
- `PlaygroundSelect` dropdown in game create/edit forms (replaces free-text "Ubicación" field); supports inline playground creation without leaving the form.
- Legacy `location` text field displayed as read-only fallback for existing games.
- Schedule and game detail pages show `playground.name` when linked, falling back to legacy `location` text.
- `AddressAutocompleteInput` combobox: debounced Nominatim proxy calls (400ms, min 3 chars, Argentina-biased); forwards pre-geocoded coordinates on selection.
- OSM attribution displayed in autocomplete dropdown and map tile layer.
- Admin layout `noPadding: true` meta support for edge-to-edge pages (e.g. the map page).
- Admin sidebar: "Canchas" navigation link (visible to Admins and Editors).
- Leaflet CSS added to global Nuxt CSS array; zoom controls repositioned to bottom-right.

### Fixed

- `AddressAutocompleteInput`: `$fetch` now uses absolute `apiBaseUrl` from `useRuntimeConfig` (was resolving relative URLs against frontend origin, causing 404).
- `ProfileEditForm.test.ts`, `AddressAutocompleteInput.test.ts`: added `vi.stubGlobal("useRuntimeConfig", ...)` to correctly stub Nuxt auto-import in Vitest.
- SSR guard added to auth middleware (fixes hard-refresh redirect on page reload).

---

## [0.6.4] — prior

### Changed

- `PlayerProfileResponse` and `UpdatePlayerProfilePayload` types consumed from `@ministrosfc/shared` (migrated from frontend-local definitions).

---

## [0.6.3] — prior

### Added

- Jersey number field added to player profile edit form.
- Live jersey preview on profile edit page.
- Player status toggle on profile edit form.
- `soccer-jersey` npm package replaces custom `JerseySvg` component.
- Player profile navigation improvements.

---

## [0.6.0] — prior

### Added

- User registration (`/register`), Google OAuth, and onboarding (`/auth/onboarding`) flows.
- Auth components: register form, sign-in, session management.
- Role-based navigation and admin controls.
- Game signup/invitation flow: `SignupAddPlayer`, roster table, capacity indicators.
