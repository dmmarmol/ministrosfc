# Feature Specification: Public Statistics & Active-Player Explainer

**Feature Branch**: `feat/028-public-statistics-active-alert`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: User description (amended 2026-12-02: public access is controlled by an admin feature flag that defaults to on; the notice is dismissible and remembered in a settings cookie): "Change how the restricted area of the public page works. The admin area is left untouched. Remove the restriction on the statistics page for registered users, so the statistics section becomes publicly available to every visitor (no login required). Also introduce an Alert (variant soft, color info) on top of every player table/list where players can be filtered by active/inactive status, explaining in Spanish that 'Los jugadores activos son aquellos que han jugado al menos 2 de los últimos 4 partidos'. The hardcoded 2 must come from the admin settings value. All strings go through i18n."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin decides whether statistics are public (Priority: P1)

An admin opens the admin settings page and finds a new section called "Feature flags", which holds on/off toggles for features. It has one toggle, "Hacer públicas las estadísticas". It is on by default, so statistics are public out of the box. When an admin turns it off, the section goes back to how it behaved before this feature (registered users only). The change takes effect without a deployment.

**Why this priority**: The club wants to be able to open or close public statistics at any time, so the whole feature hangs on this switch. The section is also the home for future on/off features.

**Independent Test**: As an admin, flip the toggle off and on and verify, as an anonymous visitor, that statistics close and open accordingly.

**Acceptance Scenarios**:

1. **Given** an admin on the settings page, **When** they look at it, **Then** they see a "Feature flags" section with a "Hacer públicas las estadísticas" toggle, and its current state is shown.
2. **Given** a fresh installation where no admin has touched the toggle, **When** an anonymous visitor opens any statistics page, **Then** it loads with full data and no sign-in prompt (the toggle is on by default).
3. **Given** an admin turns the toggle off, **When** an anonymous visitor next loads or navigates to a restricted statistics page, **Then** they are asked to sign in, and the data behind the pages is refused too.
4. **Given** the toggle is off and an admin turns it on again, **When** an anonymous visitor next opens statistics, **Then** everything is public again.
5. **Given** a non-admin user, **When** they try to change a feature flag, **Then** the change is rejected.

---

### User Story 2 - Anonymous visitors browse all statistics when public (Priority: P1)

While the flag is on, a visitor who is not signed in can see every statistics page (overview, players, rivals, tournaments, years, top scorers, and each player's stats) with the same data a registered user sees, including the summary header, the filters and the full sub-navigation.

**Why this priority**: This is the visible result of the flag: today most of the statistics section requires an account.

**Independent Test**: With the flag on, open each statistics page in a private window; every page renders its data and none redirects to sign in.

**Acceptance Scenarios**:

1. **Given** the flag is on (its default) and a visitor who is not signed in, **When** they open any statistics page (by URL or navigation), **Then** it loads with full data and no login redirect.
2. **Given** the flag is on, **When** a visitor views the statistics navigation, **Then** every statistics section is listed.
3. **Given** the flag is on, **When** a visitor uses the filters (tournament, player status, year, etc.), **Then** they work as they do for registered users.
4. **Given** the flag is off, **When** a registered user opens statistics, **Then** they see everything, as today.
5. **Given** any flag state, **When** anyone opens an admin page or an account-specific page (profile, onboarding, game signup), **Then** the existing sign-in and role restrictions apply, unchanged.
6. **Given** the flag is on, **When** any client calls an endpoint that creates, changes or deletes data, **Then** it still requires the same credentials as before; only reading statistics is opened.

---

### User Story 3 - Visitors understand what "active" means (Priority: P1)

On every public screen where a list or table of players can be filtered by active/inactive status, a small informational notice is shown above the list, whatever the state of the statistics flag. Visitors can dismiss it, and it stays dismissed on their device. The notice reads: "Los jugadores activos son aquellos que han jugado al menos N de los últimos 4 partidos", where N is the minimum number of games currently configured by admins.

**Why this priority**: Opening statistics to everyone exposes the active/inactive filter to people who do not know the club's rule; without an explanation the filter is confusing. The notice is a small, unobtrusive message, unrelated to the statistics flag, and visitors who already know the rule can dismiss it for good.

**Independent Test**: Open each player list that has a status filter and check the notice appears above it with the configured value of N.

**Acceptance Scenarios**:

1. **Given** the configured minimum is 2, **When** a visitor opens a player table/list that has an active/inactive filter, **Then** a soft informational alert above it reads "Los jugadores activos son aquellos que han jugado al menos 2 de los últimos 4 partidos".
2. **Given** an admin changes the minimum to 3 in the admin settings, **When** a visitor next loads a player list, **Then** the notice reads "…al menos 3 de los últimos 4 partidos".
3. **Given** a list where the status filter is set to "Todos", "Activos" or "Inactivos", **When** the visitor changes the filter, **Then** the notice stays visible and unchanged.
4. **Given** a player list that does not offer an active/inactive filter, **When** the visitor opens it, **Then** no notice is shown.
5. **Given** the statistics flag is on or off, **When** a visitor opens the roster (public in both states), **Then** the notice is shown in both states.
6. **Given** the notice is visible, **When** the visitor dismisses it, **Then** it disappears immediately from that list and does not appear on any other list, page or later visit on that device.
7. **Given** the visitor dismissed the notice, **When** they reload, return in a later session, or open another list, **Then** it stays hidden, with no flash of the notice before it hides.
8. **Given** the visitor's browser blocks or clears cookies, **When** they dismiss the notice, **Then** it hides for the current page view, nothing breaks, and it shows again on a later visit.
9. **Given** the configured value cannot be retrieved, **When** the list loads, **Then** the list still works and the notice shows the default minimum (2) instead of breaking or showing an empty/placeholder value.

---

### User Story 4 - Navigation and entry points follow the flag (Priority: P2)

While the flag is on, links, menus and calls to action that previously sent anonymous visitors to a reduced statistics page (or to sign in to see more) lead to the full statistics section. While it is off, they behave as today.

**Why this priority**: Without this, the content would be public but still hard to reach.

**Independent Test**: As an anonymous visitor, follow every statistics entry point on the site (header/nav, home, sub-navigation) and confirm it leads to the full section.

**Acceptance Scenarios**:

1. **Given** the flag is on, **When** an anonymous visitor follows the statistics link in the main navigation, **Then** they land on the main statistics overview, not a reduced page.
2. **Given** the flag is on, **When** an anonymous visitor opens the statistics overview, **Then** the summary header and all sections that were previously registered-only are shown.
3. **Given** the flag is off, **When** an anonymous visitor opens statistics, **Then** they see the same reduced experience as today.

---

### Edge Cases

- A visitor opens a bookmarked statistics URL that previously redirected to login with a `redirect` parameter: with the flag on (default) it loads directly; with the flag off it redirects as today.
- The flag value cannot be read by the browser: the screens assume the default (on) and nothing breaks; the data requests themselves always follow the real flag, so a restricted state is never bypassed.
- The settings cookie holds unreadable, altered or unknown content: it is ignored and rebuilt, and the notice shows as if nothing was dismissed.
- Several preferences live in the same settings cookie: dismissing the notice must not erase or change any other stored preference, and removing one preference must not touch the rest.
- The admin changes the minimum games value after a visitor dismissed the notice: it stays dismissed.
- An admin turns the flag off while a visitor is on a statistics page: the next data request or navigation is restricted; a short delay (a few minutes of caching) is acceptable.
- A signed-in user's session expires while on a statistics page: the page keeps working as public.
- The minimum-games setting is changed while a visitor has a list open: the new value appears on the next load; no live update is required.
- A single page shows several player lists with status filters: each list shows the notice above it (or one shared notice above the group, if lists share one filter).
- Statistics data is computed for registered players only or includes fields meant for registered users: any personal data that should not be public (emails, contact info, private profile data) must remain hidden from visitors.
- Admin player management lists keep their own behavior; the explainer is for public screens only (the admin area is untouched).
- The per-rival detail page and its data follow the same flag as the rest of statistics: public while the flag is on, sign-in required while it is off.
- Only the "Feature flags" section is new on the admin settings page; the existing "players minimum games" setting keeps working as is.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The admin settings page MUST have a "Feature flags" section holding on/off toggles. It MUST contain one flag, "Hacer públicas las estadísticas", with a clear on/off state. Adding future flags MUST need only a new definition, not a new screen.
- **FR-002**: Only admins MUST be able to change a feature flag; the change is saved immediately and applies without a deployment.
- **FR-003**: The "Hacer públicas las estadísticas" flag MUST be on by default, so that statistics are public unless an admin turns it off. With the flag off, the section behaves as it did before this feature.
- **FR-004**: While the flag is on (its default), all statistics pages (overview, players, rivals, tournaments, years, top scorers, per-player and per-rival detail) MUST be viewable by visitors who are not signed in, without redirect or prompt.
- **FR-005**: While the flag is on, the data behind those pages MUST be readable without signing in, and MUST NOT expose personal or private fields beyond what statistics already show to registered users.
- **FR-006**: While the flag is off, access to the pages and to their data MUST be restricted to signed-in users exactly as today, and that MUST be enforced on the data as well as on the screens.
- **FR-007**: Only read-only (GET) statistics requests may become public. Any request that creates, changes or deletes data MUST keep its current authentication, regardless of the flag.
- **FR-008**: While the flag is on, filters, summary content and sub-navigation entries previously shown only to registered users MUST be shown to every visitor, and navigation entry points to statistics MUST lead anonymous visitors to the full overview.
- **FR-009**: Admin pages, profile, onboarding and game-signup pages MUST keep their current access restrictions; nothing else in the admin area changes.
- **FR-010**: Every public player table/list that offers an active/inactive status filter MUST display a small informational notice above it, in the soft style with the info color.
- **FR-011**: The notice text MUST be, in Spanish: "Los jugadores activos son aquellos que han jugado al menos {N} de los últimos {W} partidos", where N is the admin-configured minimum number of games and W is the size of the recent-games window (currently 4).
- **FR-012**: N MUST come from the same admin setting that drives the automatic player status rule.
- **FR-013**: The settings needed by public screens (the minimum games value and the statistics flag) MUST be readable by any visitor through the same settings resource admins use, which returns every setting to admins and only the settings marked as public to everyone else; it MUST never allow changes or reveal non-public settings.
- **FR-014**: If the settings cannot be retrieved by the screens, the notice MUST fall back to the default minimum and the page MUST remain functional. The data endpoints MUST decide access from the stored flag (or the default when nothing is stored), never from what the screen assumes.
- **FR-015**: The notice MUST be one reusable component with identical wording and styling in every list, MUST NOT appear on lists without a status filter, MUST NOT need any prop from the page, and MUST NOT depend on the statistics flag.
- **FR-016**: All new user-visible text MUST go through the Spanish i18n catalog, with no hardcoded strings.
- **FR-017**: The notice MUST be dismissible with a visible close control that has an accessible name, and dismissing it MUST hide it everywhere it is used.
- **FR-018**: The dismissed state MUST be remembered on the visitor's device in one site-wide settings cookie that holds a single structured object, so that more preferences can be added later without new cookies.
- **FR-019**: Reading, writing and removing values of that cookie MUST go through one typed helper. Each stored preference has a defined name and value type; the helper MUST refuse names and values that are not defined (at compile time and at run time), MUST read and write the whole object safely, and MUST never fail on missing, blocked or corrupted cookie content.
- **FR-020**: The dismissed state MUST be available when the page is first rendered, so a dismissed notice never flashes on screen.
- **FR-021**: The feature-flag mechanism (what a flag is, how to add one, how it is enforced on the data and on the screens, its defaults and its visibility rules) and the settings cookie helper MUST be documented where future contributors and AI agents look first (project instructions, agent rules and the architecture docs), so a new flag or preference follows the same path.
- **FR-022**: The notice MUST be accessible (readable by assistive technologies, sufficient contrast) and usable on phone widths.

### Key Entities

- **Active-player minimum setting**: the admin-editable number of appearances required, within the recent-games window, for a player to count as active (default 2, range 1 to window size). Public.
- **Feature flag**: an admin-editable on/off setting that enables or disables a feature. First flag: "Hacer públicas las estadísticas" (default on). Public so the screens know whether to open.
- **Settings cookie**: one site-wide cookie holding a structured object of named visitor preferences. First preference: "active-player notice dismissed" (true/false). Not personal data and not used for tracking.
- **Setting visibility**: each setting is either public (readable by anyone) or admin-only.
- **Recent-games window**: the fixed number of most recent completed games (4) used by the rule.
- **Statistics page**: any page under the statistics section, previously partly gated by sign-in.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the flag on (default), 100% of statistics pages load their full content for a visitor with no session, with zero login redirects; with the flag off, 0 statistics pages or statistics data are available without signing in.
- **SC-002**: An admin can turn statistics public or private in under 30 seconds from the settings page, and the change is visible to visitors within 5 minutes without a deployment.
- **SC-003**: 100% of public player lists with an active/inactive filter show the explanatory notice; 0% of lists without the filter show it.
- **SC-004**: After an admin changes the minimum, the notice shows the new value on the next page load in 100% of lists.
- **SC-005**: No admin, profile, onboarding or signup page, and no data-changing request, becomes accessible without its current credentials (0 regressions).
- **SC-006**: A first-time visitor can find what "active" means without leaving the page (the explanation is visible with no interaction), and a visitor who dismisses it never sees it again on that device (0 re-appearances across reloads and pages while the cookie exists).
- **SC-007**: A future preference or feature flag can be added by following the written guide in one pass, touching only the documented files.

## Assumptions

- Statistics become public by default after this feature ships; an admin can close them at any time with the flag. Environments that already ran spec 025 have no stored override, so they pick up the default.
- "Restricted area" refers to the statistics pages that currently require a signed-in user; the admin area and account-specific pages are out of scope.
- Statistics currently shown to registered users contain no data that is private to those users; if some field is, it stays hidden and is called out during planning.
- The player lists with a status filter today are the roster, statistics players and top scorers; the planning phase will confirm the full list.
- The window size (4) is fixed in the product and read from the shared definition rather than hardcoded in the text.
- The existing default (2) and range of the setting are unchanged.
- The notice wording is a single Spanish locale; no other languages are needed.
- The existing admin settings page remains the only place to change N and the flag; a new "Feature flags" section is added to it.
- Section title is shown as "Feature flags" and the toggle as "Hacer públicas las estadísticas" (Spanish, confirmed by the user 2026-12-02).
- Browser and shared caches may delay a flag change by a few minutes.
- The settings cookie is a functional preference cookie, set only when a visitor dismisses something, lasting about a year; it does not need a consent banner. It is separate from the sign-in session.
- The dismissed state is per device and browser, not per account.
- Documentation lands in `AGENTS.md`, `.claude/rules/*`, `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` and a new `docs/guides/FEATURE_FLAGS.md`.
