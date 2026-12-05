# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/) at the project level.

Per-package history is maintained in each package's own changelog:

- [`packages/cms/CHANGELOG.md`](packages/cms/CHANGELOG.md)
- [`packages/shared/CHANGELOG.md`](packages/shared/CHANGELOG.md)
- [`packages/frontend/CHANGELOG.md`](packages/frontend/CHANGELOG.md)

---

## [Unreleased]

### Added

- Admin player edit (spec 039): a "Partidos jugados" box next to the form (below it on small screens) lists the games the player confirmed, newest first, with a link to each game, the position played and goals, assists, yellow and red cards, all editable. "Cantidad" (25, 50, 100, Todos) and an order dropdown (newest or oldest first) sit in the box heading and live in the URL.
- Cancelar and Guardá los cambios moved to the top right of the player edit page, as in the game form. One save stores the player and every changed game together, or nothing at all; Cancelar discards the edits. The creation page is unchanged.

### Fixed

- Admin players list: "Todos los estados" now lists active and inactive players (it only loaded active ones).

---

## [1.4.0] - 2026-12-04

### Summary

Minor release: the site can now be installed as an app on Android and iOS, and public pages you already visited keep opening without a connection.

### Added

- Installable app (spec 038): web app manifest and icons, so Android offers a WebAPK and iOS can add the site to the Home Screen. See `docs/guides/PWA_INSTALL.md`.
- Install banner on the home page: opens the browser's install dialog, or shows an "Add to Home Screen" hint on iOS and Firefox for Android. It stays hidden for 15 days after it is dismissed (stored in the `mfc-settings` cookie as `installBannerDismissedAt`) and never shows to users who already installed the app.
- Offline support: public pages already visited and anonymous data open without a connection, with a notice that the data may be out of date.
- Offline page: anything private or never visited shows "En este momento no puedes ver datos porque estás sin conexión".
- Privacy rule for the offline store: nothing that needs sign-in is ever stored (admin, profile, requests with a token). Stored statistics are deleted when "Hacer públicas las estadísticas" is turned off.
- `create-release` skill: when `gh` is not signed in to the personal account, it writes the PR title and body to paste.

---

## [1.3.0] - 2026-12-03

### Summary

Minor release: pages are now hidden from search engines by default so player names never show up in search results. It also adds a share button on player and statistics pages, a page loading bar, and new year and count filters on the schedule page.

### Added

- Search-engine privacy (spec 037): every page is `noindex, nofollow, noarchive, nosnippet` (header and meta tag) unless its exact path is allowlisted in `packages/frontend/seo-rules.ts` (`/schedule`, `/tournaments`). See `docs/guides/SEO_INDEXING.md`.
- Share button: an icon-only "Compartir" button opens the device share sheet (or copies the link) on the player page and at the far right of the statistics tabs row. It is hidden while statistics need sign-in.
- Page loading bar: a thin blue bar under the navigation header fills left to right when a page change takes more than 200 ms. Query-only changes never show it.
- Schedule filters (spec 030): "Cantidad" (25, 50, 100, Todos) and "Año" selects on `/schedule`, kept in the URL (`?limit=`, `?year=`).
- `GET /api/v1/games` accepts `year`, and an absent or empty `limit` returns every matching game. New public `GET /api/v1/games/years` lists the years of all games.
- `speckit.new` skill to create and renumber spec folders.

### Changed

- The hardcoded limit of 50 games on `/schedule` is gone. "Todos" lists every game.

### Fixed

- `GET /api/v1/games?page=2&limit=N` returned an empty page because the offset was applied twice.

---

## [1.2.2] - 2026-12-03

### Summary

Patch release: the rival statistics page now highlights the best win and the worst defeat, and the Deploy workflow can be run manually against production (from `main` only).

### Changed

- `Deploy` workflow: manual runs accept `production` as the environment. Production is only allowed from `main`; any other branch fails in the `decide` job before tests run. Docs and the `promote-to-prod` skill updated.

### Added

- Rival statistics page: "Mejor victoria" and "Peor derrota" cards with the score and date, linking to the game. They follow the year and playground filters.
- `findMatchRecords` util: widest goal margin wins; ties go to the match with more goals for a win and more goals against for a defeat.

---

## [1.2.1] - 2026-12-02

### Summary

Patch release: the top-scorers filter no longer snaps back to "Activos", the top-scorers API only lists players with goals, and player names read consistently across the home page, ranked lists and roster cards.

### Changed

- Home page lineup names read `Nombre "Apodo" Apellido`; the nickname and last name are left out when missing.
- Ranked lists (top scorers, tournament scorers) and the roster card show the first name in place of a missing last name, with the nickname next to the position. A name field that is blank or "-" counts as missing.
- `GET /api/v1/statistics/top-scorers` no longer returns players with 0 goals, and the limit counts only players who scored.
- Roster cards fill their grid cell and line up the Position + Nickname row at the bottom of the card.

### Fixed

- Choosing "Todos" in the player-status filter on `/statistics/top-scorers` no longer fires a second request that resets it to "Activos".

---

## [1.2.0] - 2026-12-02

### Summary

Minor release: the admin game form is fixed (picking a player works, and the game, its lineup and the goals are saved with one button), the home page gets a full-width team photo behind the next-game section on larger screens, signed-out visitors can open any player's page, and links no longer prefetch a page for every card on screen.

### Changed

- The "Guardá el partido" button sits at the far right of the "Programar Partido" / "Editar Partido" title line with "Cancelar" to its left; the position selector above the player dropdown is gone (a participant's position is chosen in the table, whose placeholder now reads e.g. "CB Posición habitual"); a game cannot be saved with more players than its cap.
- Links prefetch a page's payload only on hover or focus, so the roster no longer fires a `_payload.json` request per visible player card.
- Spec folder `029-fix-shared-esm-and-register` renumbered to `036-fix-shared-esm-and-register` to make room for the new spec 029 (`029-fix-game-create-form`).

### Added

- Home page photo backdrop: from 768px up, the club photo sits full-width behind the next-game ticket, or behind "Sin partido programado" when there is no game, with white text in both color modes. Mobile keeps the plain layout and never downloads the image.
- Goals on the game form: "Goles de Ministros" and "Goles del rival" inputs for anyone who can create or edit a game; the goals typed per player can never add up to more than the Ministros goals, and goals need a team total. A game side with no score shows a dash in the games list and the game detail.

### Fixed

- Admin game form (`admin/games/create` and edit): picking a player now adds them to the participants table (it did nothing on a new game), the lineup, its positions and match stats are saved together with the game by the single "Guardá el partido" button instead of one request per player, and leaving without saving creates nothing.
- Signed-out visitors can open the detail page of any player, active or inactive; it no longer redirects them to `/roster`. The roster and its filters are unchanged.

---

## [1.1.0] - 2026-12-02

### Summary

Minor release: statistics become public behind an admin feature flag, with a dismissible active-player notice. Player pages now open correctly when visited directly and share with link previews, and workflows gain job summaries and a guarded production database reset.

### Changed

- **Statistics are public by default** (spec 028): every statistics page and the team and rival statistics endpoints no longer need sign-in while "Hacer públicas las estadísticas" is on. Turning it off restores the previous registered-users-only behavior, on the pages and on the data. Mutating routes are unaffected.
- `GET /api/v1/settings` is no longer admin-only: admins still get every setting, everyone else only the settings marked public.
- "Reset CMS Database" can now wipe production as well as development. Production needs the typed confirmation `RESET_PRODUCTION_DB`, runs only from `main` and follows the `production` environment's protection rules; the script refuses a `CMS_APP_NAME` that does not match the chosen environment.
- `CMS_APP_NAME` and `CMS_ADMIN_EMAIL` are read from GitHub environment **variables** instead of secrets (create them as variables in the `development` and `production` environments before running the seed or reset workflows).
- Constitution v1.13.0: Page Meta Declaration gains the "Public when flag" access category.

### Added

- **Feature flags**: a new "Feature flags" section in `/admin/settings` holds on/off toggles that admins flip at runtime, without a deployment. First flag: "Hacer públicas las estadísticas" (`features.statisticsPublic`), on by default. See `docs/guides/FEATURE_FLAGS.md`.
- A small, dismissible notice above every public player list with an active/inactive filter (roster, statistics players, top scorers) explaining what "active" means. Closing it is remembered in a typed settings cookie (`mfc-settings`, see `docs/guides/SETTINGS_COOKIE.md`).
- Open Graph and Twitter meta tags and a canonical URL on the player page, so shared links (WhatsApp and similar) preview the player's name, position, jersey number, career stats and photo, falling back to the club crest.
- `runtimeConfig.public.appUrl` (from `NUXT_PUBLIC_APP_URL`) to build absolute share URLs, falling back to the request origin.
- `UiSpinner` loading spinner, shown by the loading state of `UiSheetMessage` on every public page that loads data, and by the game page, `PageLoading` and the pending-approvals page.
- Every workflow writes a table to its job summary (environment, branch, commit, result); Deploy adds a run overview with the apps deployed and the smoke-test settings, and each app's table shows its URL.
- Guides for contributors and agents: `docs/guides/FEATURE_FLAGS.md` and `docs/guides/SETTINGS_COOKIE.md`, linked from `AGENTS.md`, the agent rules, the `web-coder` skill and the CMS architecture overview.

### Fixed

- Opening a player URL directly (new tab, pasted link) no longer renders "Jugador no encontrado": failed or missing server loads answer 503/404 so the public page cache never stores them, and the browser retries after hydrating.
- The redirect that sends signed-out visitors away from inactive players now runs on the client, so signed-in users opening the URL directly are no longer bounced.

---

## [1.0.0] - 2026-12-01

### Summary

Major release: promotes everything built since the first production release to `main` (versions 0.15.0 to 1.0.0), including the sheet redesign, URL-synced filters, multi-position players, automatic player status and the "Invitado por" player dropdown fix.

### Changed

- `UiPlayerSelect` loads its own players when no list is passed and accepts `excludeIds`; the game page no longer fetches players itself.

### Fixed

- The "Invitado por" field of the player form (create and edit) listed no players; it now uses the shared player dropdown with every player and their status, hides the player being edited, and can be cleared (spec 027).
- The public roster no longer reuses cached data from a different status filter: roster data is keyed by the selected status.

---

## [0.21.2] - 2026-12-01

### Summary

Patch release (spec 027): the admin game page can now add any player, active or inactive, and the position and player dropdowns render with the site's look.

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

Minor release (spec 025): a player's Activo/Inactivo status is now calculated from the team's recent games instead of being loaded by hand, with a manual override and a new admin settings section.

### Changed

- The CSV import puts every imported player on Auto and ignores the status column; statuses are calculated once after the import.
- `PATCH /api/v1/players/:id/status` accepts `{ statusMode: "AUTO" }` or `{ statusMode: "MANUAL", status }`; the previous `{ status }` body still works and pins the status. Guests cannot be set to Auto (422).

### Added

- Calculated status: a registered player is Activo with at least the minimum number of appearances (two by default) in the team's last four completed games, recalculated after a game completes, after attendance corrections, when a player is switched to Auto, when the setting changes, and once after a CSV import.
- Admin status control with Activo, Inactivo and Auto. Activo and Inactivo pin the status; Auto hands it back and recalculates right away. Public pages keep showing only Activo or Inactivo.
- Admin section `/admin/settings` (Admin only, sidebar entry "Configuración") with "Cantidad mínima de partidos para que un jugador se considere activo" (1 to 4, default 2); saving it recalculates every Auto player.
- One-time backfill `npm run backfill:player-status -w @ministrosfc/cms` (also runnable on Fly) to calculate statuses after the migration.

---

## [0.20.1] - 2026-12-01

### Summary

Patch release: the CSV import no longer dies when Fly.io autostops an idle machine mid-run, and request logs no longer leak auth credentials.

### Fixed

- CSV import jobs survive Fly autostop: while a job runs, the machine pings its own public health URL every 10 seconds so the proxy keeps seeing traffic (previously the job ended as `JOB_INTERRUPTED`).
- Request logs no longer include the `authorization` and `cookie` request headers or the `set-cookie` response header.

---

## [0.20.0] - 2026-12-01

### Summary

Minor release: the club's real logo replaces the "M" placeholder crest, gets its own favicon, and appears as a faded watermark on the home match ticket.

### Changed

- The club crest in the header and the match ticket is the real club logo image instead of a black circle with a white "M".

### Added

- Favicon (`public/favicon.jpeg`), a separate copy of the logo so the tab icon can be replaced independently.
- Home match ticket: a faded logo watermark centered on the right edge, showing only its left half.

---

## [0.19.0] - 2026-12-01

### Summary

Minor release (spec 026): a player can play in several positions. The position is recorded for each game, players show their latest position, and the player page lists the positions they have played and their record as goalkeeper.

### Changed

- Roster, player page and statistics show a player's current position (latest played game); the roster filter and order use it.
- Wing-backs (RWB, LWB) are listed under Mediocampo on the roster; RB and LB stay under Defensa.
- Existing appearances take the player's default position through a migration, so history starts filled and later changes of the default do not rewrite it.
- In local development the browser no longer reuses API responses for five minutes; production keeps its cache windows.

### Added

- Position per game appearance: seeded from the player's default, editable by admins and editors in any game status, and selectable when adding a player to a game.
- `apariciones.csv` import and the `seed-import` script load the `Posicion` column (the file prevails over the default, an empty cell keeps the stored value, unknown values warn).
- Player page: positions played grouped by line with their games, each opening to the specific positions, plus a goalkeeper record (games, goals conceded, clean sheets) for anyone who has kept goal.
- `PATCH /api/v1/games/:gameId/participants/:participantId/position`, `GET /api/v1/statistics/players/:id/positions` and an optional `position` on `POST …/participants/:participantId`.
- Reusable `requireEditorAccess` / `requireAdminAccess` guards, and shared `PositionGroup` and position-history types.

### Fixed

- The all-players statistics table no longer keeps a stale position (or a deleted player) after a position change.

---

## [0.18.0] - 2026-11-30

### Summary

Minor release: the home page shows the next game as a tilted match ticket stacked over a second ticket, and the club crest becomes a single shared component.

### Changed

- Home: the next game is a match ticket (rival, date, time, venue, state, "Cómo llegar") with a tear-off stub, tilted -2° over a blank second ticket. It straightens on hover or focus, and not under reduced motion.
- The game detail page keeps its current layout.

### Added

- `UiCrest` component: the single place that draws the club crest, used by the sheet header and the ticket, so a logo image can replace it in one edit.
- Ticket styles in `sheet.css`, plus `DESIGN.md` documentation of the ticket and the crest.

---

## [0.17.0] - 2026-11-28

### Summary

Minor release implementing spec 024: every list page keeps its filters in the URL, so a filtered view can be shared and survives a reload, and the roster status dropdown opens to signed-out visitors. Also ships the DEV fix that keeps refresh tokens when Redis is disabled.

### Added

- Filters on every list page now live in the URL, so a filtered view can be shared and survives a reload: roster (`search`, `positionFilter`, `statusFilter`), schedule (`view`, `opponentFilter`), tournaments (`formatFilter`), admin players, admin games, admin pending approvals and the admin tournaments column sort (`sort`, `order`). Choosing a filter's "all" option removes its param, and invalid values fall back to the default.
- The roster status dropdown is now open to signed-out visitors (default Activos; signed-in users default to Todos).

### Changed

- Statistics, player-year, admin games and pending-approvals filters use one shared mechanism (`useUrlFilter`, `useUrlFilters`, `useUrlSort` on top of `useQueryParams`); existing shared links keep working. Admin games now writes changes back to the URL, and pending approvals searches as you type.
- Constitution amended to v1.12.0 (URL query management).
- `deploy.yml` comment now describes the last-successful-run diff base accurately (spec 022 follow-up).

### Fixed

- Deployments with Redis disabled (local development and the DEV apps) now keep refresh tokens in an in-process store, so a signed-in session can be renewed instead of failing after the access token expires.

---

## [0.16.0] - 2026-11-25

### Summary

Minor release implementing spec 023: the public site, auth pages and admin shell move to the "Planilla en Triplicado" sheet design (with a dark theme and Spanish i18n), and the tournaments list gains win/draw/loss records.

### Changed

- Home, roster, player profile, statistics, game detail, schedule, tournaments, login, registration, onboarding and profile pages are rebuilt on the sheet design system.
- Statistics become ranked rows (one headline number, sort chips, tap to open the rest); every position shows as a badge with its readable name.
- The schedule is a month-grouped fixture sheet showing next and previous matches together.
- The admin panel and the signup route are re-themed with the sheet tokens (layout only; internals unchanged).
- The public header, navigation and footer keep one width on every page and fit at 320px.

### Added

- Dark "negative print" theme with a color-mode toggle on public pages.
- `@nuxtjs/i18n` (Spanish only): every public-site string goes through `t()`, and a test fails on undefined keys.
- Win/draw/loss record on each tournament in the list; `GET /api/v1/tournaments` returns `ministrosRecord` on every row.
- Player rival breakdown includes assists, cards and the playground of each match, listed as single-open ranked rows.
- Cards shown as yellow and red squares on the game detail.
- Branded error page, shared sheet building blocks and the sheet palette as Tailwind colors.

### Fixed

- The home picks the nearest upcoming game when more than five are scheduled.
- The top-scorers page no longer logs a hydration mismatch.
- The shared `MinistrosRecord` type matches what the API returns.
- Public end-to-end specs follow the redesigned markup.

### Removed

- Unused old-look components and the `default` layout.

---

## [0.15.0] — 2026-11-23

### Summary

Minor release implementing spec 022 (first production release): a merge to `main` now deploys production automatically with tests, migrations, health checks and automatic rollback; the CMS and frontend ship separately; and the changes that were exhausting the free database allowance are fixed. Production owner-run bootstrap steps are documented in `docs/guides/DEPLOYMENT.md`.

### Changed

- Production deploys on merge to `main` (DEV on `develop`) instead of on a published release; the CI workflows are test-only and reusable, and workflows use least-privilege permissions and a pinned `flyctl` action.
- `/api/v1/health` is dependency-free; game statuses sync at startup and, throttled, when games are read, instead of every 5 minutes, so an idle environment no longer wakes the database.
- Photo storage (Cloudinary) is optional at launch, DEV runs without Redis (`REDIS_DISABLED`), and production requires `APP_ENV=production`, Redis and HTTPS CORS origins.
- Public pages are cached for 5 minutes in production builds; DEV blocks crawlers, abusive crawler user agents are refused and SSR requests are rate limited per IP.
- Nuxt UI built-in texts, such as empty tables, are shown in Spanish.

### Added

- `Deploy` workflow with per-app deployment measured from the last successful run, smoke tests, queueing per environment and automatic rollback; `Rollback` workflow and `scripts/deploy/` helpers.
- Per-environment Fly config (`fly.development.toml`, `fly.production.toml`) for both apps, with scale to zero, liveness checks and migrations over the direct database URL.
- `GET /api/v1/health/ready` (database and Redis, cached 30 s) and `GET /api/v1/config` (capability flags such as `photoUploadsEnabled`).
- Environment-aware `robots.txt`, `X-Robots-Tag: noindex` outside production and `useCmsCapabilities` in the admin player form.
- Deployment runbook (`docs/guides/DEPLOYMENT.md`) with secrets matrix, owner bootstrap, rollback and troubleshooting; spec 022 documents.

### Fixed

- Both container images no longer copy `.env*` files; a test guards it.
- The "Reset CMS Database" workflow can no longer target production, and seeding the production admin needs a typed confirmation.

### Removed

- The shared `fly.toml` files and the release-triggered production deploy path.

## [0.14.0] — 2026-11-23

### Added

- **spec 022 — First production release and automated production deployment**: specification for the first production launch (empty database plus admin, data loaded later through the administrator CSV import; photo upload deferred), merge-to-`main` production deployment with health checks and rollback, reproducible environments and secrets documentation, protection of production from destructive workflows, and bounding database compute usage (idle wake-ups and non-human traffic). Specification only; implementation follows in later releases.

### Changed

- Renumbered the spec folders `022`–`029` to `023`–`030` to make room for spec 022.

## [0.13.0] - 2026-11-23

### Summary

Minor release delivering the spec 021 pre-release bugfixes: reliable game-save and returnUrl navigation, a clearer public roster, a legible dark mode with a toggle, Spanish API messages, and removal of the ambiguous "Temporada" competition type, plus several regressions found during browser QA.

### Changed

- Saving a game returns to a validated internal `returnUrl` (or `/admin/games`) and the games list refetches fresh data; admin back actions use a shared `BackButton`.
- Public roster search covers all registered players and switches the filter to "Todos"; status labels show above each card when "Todos" is selected.
- Dashboard "Partidos recientes" is a `UTable` whose edit action opens `/admin/games/:id`, and the dashboard now uses `useGames` and `usePlayers`.
- CMS API errors and validation messages are returned in Spanish.
- Dark mode is legible across public and admin pages and keeps the brand blue.

### Added

- Icon-only dark mode toggle in the public nav and admin header.
- Creating an opponent team from the game form restores the unfinished game and selects the new team.
- Shared `BackButton`, `returnUrl` resolver and `usePlayers` composable.
- Shared types: `PaginatedResponse`, `PlayerListQuery`, `GameListQuery`, `competitionTypeLabels`.
- `AGENTS.md` and Claude Code assets under `.claude/` (skills, spec-kit commands, subagents, rules), including a `create-pr` skill.

### Fixed

- Editing a game shifted its date and time by the UTC offset on every save.
- Team, playground and tournament forms reloaded the page before the returnUrl redirect ran.
- The game form listed only the first 20 opponent teams.
- The dashboard recent-games table crashed when the list API returned no participants.
- Home hero overflowed horizontally at 320px.

### Removed

- `CompetitionType.SEASON` ("Temporada"); a migration converts existing games and tournaments to `LEAGUE`.

## [0.12.0] — 2026-05-03

### Added

- **spec 020 — Nuxt / UI / Tailwind upgrade**: Upgraded frontend to Nuxt 4.4.2, @nuxt/ui 4.7.1, and Tailwind CSS v4.2.4. New `theme.css` design-token system with `:root` / `[data-theme="dark"]` CSS variable pattern. Reusable `UButton`, `UiPositionSelect`, and `UiPlayerStatusSelect` shared select components. `PlayerForm` shared component for create and edit player pages. `LoadingOverlay` component.
- **spec 019 — Registration approval workflow**: New registrations are held in `PENDING_APPROVAL` state until an Admin or Editor reviews them. Reviewers can approve (with or without merging an existing orphan player) or deny (hard-deletes the user). Concurrent reviewer conflict is prevented via optimistic lock (409). Post-approval merge available from `/admin/users/{userId}` user edition screen. `NotificationSender` interface contract added for future email integration.
- **spec 019 — Admin pending-approvals UI**: New `/admin/users/pending-approvals` page with `PendingApprovalQueue`, `PendingApprovalReviewPanel`, and `UserEditorPanel` components. Orphan-player match suggestions ranked by name similarity + email score.

### Changed

- `AuthService.register` now returns `202 { status: "pending" }` with no JWT tokens instead of issuing tokens immediately.
- `AuthService.login` rejects pending users with `403 PENDING_APPROVAL`.

### Fixed

- Replaced `bcrypt` native addon with `bcryptjs` to resolve CI install hangs on ARM/musl targets.
