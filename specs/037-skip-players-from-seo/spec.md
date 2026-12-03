# Feature Specification: Keep Player Data Out of Search Engines, Share Button and Page Loading Indicator

**Feature Branch**: `feat/037-skip-players-from-seo`

**Created**: 2026-12-03

**Status**: Draft

**Input**: User description: "In spec 037, create a spec to prevent individual players data to be crawled by SEO bots. I don't want player names of anyone to appear as a search result of any browser. Also, as part of this spec, consider adding a page-level loading spinner when doing a route change (no query-param change)"

**Follow-up input**: "Extend the spec scopes to add a \"Share\" button with device native behavior inside the player/{player.id} page so a user can share the player.id page. Do this also for each public statistics/* page. In statistics, locate this share button at the far right of the same container element where the tabs are placed. Use an mdi share icon for this Icon Button. Actually, place this IconButton share button in every page where there're button like tabs to filter routes. List them"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Player names never appear in search results (Priority: P1)

A club member (or anyone else) searches for a player's name in a web search engine. Nothing from the Ministros FC site that shows that player (their profile, a roster entry, a statistics line, a game lineup) is listed as a result, and no cached copy or snippet exposes the name.

**Why this priority**: These are amateur players whose names the club has not agreed to publish to the open internet. This is a privacy commitment and the core purpose of the spec.

**Independent Test**: Request every public page that shows individual player data as a search-engine crawler and check that each one tells the crawler not to index it, not to show snippets and not to keep a cached copy. Then confirm that pages with no player data are unaffected.

**Acceptance Scenarios**:

1. **Given** a public page that shows a player's profile, **When** a search-engine crawler requests it, **Then** the response instructs the crawler not to index the page, not to follow its links, and not to show a snippet or cached copy.
2. **Given** a public page that lists players (roster, top scorers, player statistics, game lineups), **When** a crawler requests it, **Then** the same instruction is returned.
3. **Given** a page that shows a player's name only through the visitor's own sign-in (admin or profile pages), **When** a crawler requests it, **Then** the same instruction is returned.
4. **Given** a public page that never shows individual player data (for example an informational page), **When** a crawler requests it, **Then** it is not blocked, so the club's public presence is not harmed.
5. **Given** a human visitor opens any of these pages, **When** the page loads, **Then** it looks and behaves exactly as before.

---

### User Story 2 - New pages are covered by default (Priority: P2)

When someone adds a new page that shows player data in the future, it is kept out of search engines without anyone having to remember to do it.

**Why this priority**: A rule that depends on remembering every new page will eventually leak a name. Protection that is on by default and has to be switched off deliberately is much safer.

**Independent Test**: Add a page that shows player names, with no extra configuration, and confirm that a crawler is told not to index it. Add a page explicitly marked as safe to index and confirm it stays indexable.

**Acceptance Scenarios**:

1. **Given** a new page with no search-engine setting, **When** a crawler requests it, **Then** it is treated as not indexable.
2. **Given** a page deliberately marked as safe to index, **When** a crawler requests it, **Then** it can be indexed.

---

### User Story 3 - Visible progress when moving between pages (Priority: P3)

A visitor taps a link that takes them to a different page. While the next page is loading, a page-level loading indicator is shown, so the screen does not look frozen. When the page is ready, the indicator disappears.

**Why this priority**: It improves how responsive the site feels, but it does not affect privacy. It is bundled here by request and can ship independently.

**Independent Test**: On a throttled connection, navigate from one page to another and observe the indicator appear and then disappear. Change only a filter (query string) on the same page and observe that no indicator appears.

**Acceptance Scenarios**:

1. **Given** a visitor is on any page, **When** they navigate to a different page and loading takes noticeable time, **Then** a page-level loading indicator is shown until the new page is ready.
2. **Given** a visitor is on the schedule page, **When** they change a filter that only updates the query string, **Then** no page-level indicator is shown.
3. **Given** navigation fails or is cancelled, **When** the visitor stays on or returns to a page, **Then** the indicator is dismissed and never stays on screen.
4. **Given** the next page loads almost instantly, **When** the visitor navigates, **Then** the indicator does not flash on screen.
5. **Given** the visitor prefers reduced motion, **When** the indicator is shown, **Then** it does not rely on animation to communicate progress.

---

### User Story 4 - Share a player or a statistics page with the device share sheet (Priority: P2)

A visitor wants to send a link to a player's page or to a statistics page to a teammate. They tap a share icon button and the device's own share sheet opens (messaging apps, email, copy link and so on) with the page's title and address already filled in. On a device or browser with no native share sheet, the button copies the address and tells the visitor it was copied.

**Why this priority**: Sharing is the legitimate way people spread these pages now that search engines will not. It is independent of the privacy work and of the loading indicator.

**Independent Test**: Open a player page and a statistics page on a phone, tap the share icon, and confirm the share sheet opens with the right title and address. Repeat on a desktop browser without a share sheet and confirm the address is copied with a confirmation message.

**Acceptance Scenarios**:

1. **Given** a visitor is on a player page, **When** they tap the share icon button, **Then** the device share sheet opens with the player's page title and its address.
2. **Given** a visitor is on any statistics page that shows the section tabs, **When** they look at the tabs row, **Then** the share icon button is at the far right of that same row, on the same line as the tabs.
3. **Given** a visitor is on a statistics page with filters applied in the address, **When** they share, **Then** the shared address is the current address including those filters.
4. **Given** the device has no native share sheet, **When** the visitor taps the button, **Then** the page address is copied and a short Spanish confirmation is shown.
5. **Given** the visitor dismisses the share sheet without choosing anything, **When** the sheet closes, **Then** no error is shown.
6. **Given** the visitor uses a keyboard or screen reader, **When** they reach the button, **Then** it is focusable and announced with a Spanish label that says it shares the page.

---

### Edge Cases

- A crawler ignores the instructions (some bots do). The spec covers well-behaved search engines; blocking abusive bots is out of scope.
- Pages that were already indexed before this change remain in search results until the engines re-crawl them. Requesting removal from the major engines is a manual step, noted under Assumptions.
- Public sharing previews (link previews in chat apps) read the same page; the page title must not be changed to hide names in a way that breaks them, and previews are not treated as search results.
- Statistics pages are public only while the "public statistics" setting is on. The crawler instruction applies in both states.
- A page shows a player name only after data loads. The instruction must be present in the first response a crawler receives, not added afterwards.
- Navigation to the same page with only a different query string, or only a different anchor, must not trigger the indicator.
- Rapid successive navigations must not leave several indicators on screen or one stuck indicator.
- Error pages shown after a failed navigation must not keep the indicator visible.
- The tabs row wraps on narrow screens. The share button must stay at the far right of the row and never be pushed off screen or hidden.
- Statistics pages are viewable by visitors only while the "public statistics" setting is on. While it is off, the pages need sign-in and the share button is hidden, because a recipient who is not signed in could not open the link.
- The sharing action is started by the visitor and sends only the page address and title. It never sends player data that is not already on the page.
- The page title used for sharing must be ready before the button is usable, so the share sheet never opens with an empty or generic title for a player page that is still loading.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST instruct search-engine crawlers not to index, not to follow links from, and not to show snippets or cached copies of every page that shows individual player data.
- **FR-002**: The crawler instruction MUST cover player profile pages, the roster, top scorers, per-player statistics, game pages that list players, and any other page, public or signed-in, that shows a player's name.
- **FR-003**: The crawler instruction MUST be present in the first response returned for a page, before any client-side loading.
- **FR-004**: The system MUST apply the instruction to all pages by default, and a page MUST need an explicit, deliberate marker to be indexable.
- **FR-005**: Pages that never show individual player data MAY be marked indexable, but this spec does not require any page to be.
- **FR-006**: The site's crawler policy file MUST NOT list the protected pages in a way that stops well-behaved crawlers from reading the instruction in FR-001, because a crawler that cannot read a page cannot learn that it must not index it.
- **FR-007**: The system MUST NOT publish a site map or any other list that exposes player pages or player names.
- **FR-008**: The system MUST NOT change how pages look or behave for human visitors because of FR-001 to FR-007.
- **FR-009**: The system MUST show a page-level loading indicator while a navigation to a different page is in progress.
- **FR-010**: The system MUST NOT show the page-level loading indicator when a navigation changes only the query string or the anchor of the current page.
- **FR-011**: The loading indicator MUST disappear when the navigation completes, fails or is cancelled.
- **FR-012**: The loading indicator MUST NOT appear for navigations that finish within 200 ms, so fast navigations do not flash.
- **FR-013**: The loading indicator MUST work on public pages and on admin pages, and its text, if any, MUST be in Spanish.
- **FR-014**: The loading indicator MUST respect the visitor's reduced-motion preference and MUST remain understandable to screen-reader users.

- **FR-015**: The player page MUST show a share icon button that opens the device's native share sheet with the page's title and address.
- **FR-016**: Every statistics page that shows the section tabs MUST show a share icon button at the far right of the same container that holds the tabs, on the same line.
- **FR-017**: The share button MUST be an icon-only button using the Material Design "share" icon, with an accessible Spanish label and a visible keyboard focus state.
- **FR-018**: When the device or browser has no native share sheet, the button MUST copy the page address instead and show a short Spanish confirmation. If copying also fails, it MUST show a short Spanish error.
- **FR-019**: A visitor dismissing the share sheet MUST NOT cause an error message.
- **FR-020**: The shared address MUST be the current page address, including query-string filters on statistics pages.
- **FR-021**: The share button MUST be shown on every page that has tab-like buttons navigating between routes, as listed under Pages With Route Tabs. It MUST be hidden on statistics pages while they require sign-in.

### Pages With Route Tabs

Pages with buttons that work like tabs to move between routes, and where the share button is placed:

| Page | Tab-like buttons | Share button |
|------|------------------|--------------|
| `/statistics` (General) | Statistics tabs row: General, Goleadores, Jugadores, Rivales, Por año, Por torneo | Yes, far right of the tabs row |
| `/statistics/top-scorers` | Same tabs row | Yes, far right of the tabs row |
| `/statistics/players` | Same tabs row | Yes, far right of the tabs row |
| `/statistics/rivals` | Same tabs row | Yes, far right of the tabs row |
| `/statistics/rivals/{id}` | Same tabs row | Yes, far right of the tabs row |
| `/statistics/years` | Same tabs row | Yes, far right of the tabs row |
| `/statistics/tournaments` | Same tabs row | Yes, far right of the tabs row |
| `/players/{id}` | None (no tabs row) | Yes, in the page header area, as requested |

Considered and not included:

- **Main site menu** (Plantilla, Calendario, Torneos, Estadísticas), shown on every public page: it is global site navigation rather than tabs that filter a page's content, and a share button there would appear on every page, including login and onboarding.
- **Admin sidebar:** a vertical menu on signed-in admin pages, not tabs, and admin pages are not meant to be shared.
- **Home page section links:** large links to sections, not tabs.

### Key Entities *(include if feature involves data)*

- **Protected page**: any page that shows individual player data (name, photo, statistics or lineup entry). Attributes: whether it is public or signed-in only, and its indexing instruction.
- **Indexable page**: a page deliberately marked as safe for search engines because it shows no individual player data.
- **Share button**: an icon button on a player page or in the statistics tabs row. It shares the current page address and title through the device, or copies the address when sharing is unavailable.
- **Navigation**: a move between pages. It is either a page change (shows the indicator) or a same-page change in query string or anchor (does not).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of pages that show individual player data return the do-not-index instruction in their first response, verified by an automated check over every such page.
- **SC-002**: Within 8 weeks of release, a web search for the exact name of any current player combined with the club name returns no result from the club's site in the major search engines.
- **SC-003**: A newly added page with no search setting is non-indexable in 100% of cases.
- **SC-004**: No visible change to any page for human visitors, verified by the existing page and component tests continuing to pass without edits. Only the server tests that asserted the old robots-header behavior, and the test that mounts the app shell (which gained the robots meta and the spinner), change.
- **SC-005**: On a throttled connection, 100% of page-to-page navigations that take more than 300 ms show the loading indicator, and 0% of query-string-only changes show it.
- **SC-006**: The loading indicator is never left on screen after a navigation ends, in 100% of tested success, failure and cancellation cases.
- **SC-007**: On a phone with a native share sheet, a visitor can share a player page or a statistics page in no more than 2 taps from the page.
- **SC-008**: The share button is present on 100% of the pages in the Pages With Route Tabs list when they are viewable, and absent on every page outside that list.
- **SC-009**: On a browser without a share sheet, 100% of taps on the share button end with either a copied address and a confirmation, or a clear error message.

## Assumptions

- "SEO bots" means well-behaved search-engine crawlers that honour page-level indexing instructions. Blocking scrapers or hostile bots is out of scope.
- Player names are protected wherever they appear: not only the individual profile pages but also lists, statistics and lineups, since a name on any of them can become a search result.
- The club does not currently depend on search traffic to any page that shows player data, so no loss of discoverability is accepted for these pages.
- Player data already indexed before release must be removed through the search engines' removal tools. That is a manual step by the site owner and is not part of the automated feature.
- Pages are rendered on the server, so the instruction can be included in the first response.
- The loading indicator reuses the existing look of the public "sheet" design and the admin layout, and any user-visible text goes through the existing Spanish message catalog.
- A short delay of about 200 ms before the indicator appears is a reasonable default, and fast navigations below it show nothing.
- This feature adds no new data, no new permissions and no change to the API.
- The share button follows the same visual style as the existing sheet design and lives with its container, so it does not add a new layout.
- Sharing a player's page does not conflict with keeping it out of search engines: the visitor chooses to send the link, and the existing link-preview details (title, description, image) keep working for chat apps.
- Share text is the page title plus the address. No extra text is added.
- Statistics pages that need sign-in (while the public statistics setting is off) do not show the button.
- Pages with tab-like buttons today are only the statistics section; the list above should be revisited if new tab rows are added later.
