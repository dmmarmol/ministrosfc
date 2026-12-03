# Feature Specification: URL-Synced Filters

**Feature Branch**: `feat/024-url-synced-filters`

**Created**: 2026-11-25

**Status**: Implemented

**Input**: User description: "All public and private (admin) page URLs that display UI filters (search inputs, selects, dropdowns, toggles, tab-like filter buttons) must represent those filters as query-string params, making the filtered URL shareable. Admin URLs still require login. First inventory every page with filter form fields; use each field's id as the query-string name; a param present at first render populates the filter and both stay in sync. An 'all' option removes the param from the URL." Supersedes the partial scope of `specs/020-table-filters-query-params` (admin players/games search).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Share a filtered public list (Priority: P1)

A visitor filters the public roster, schedule or tournaments list (for example players named "Gom" who play as defenders, or only games against one rival) and copies the address bar. Anyone opening that link sees the same filtered list, with the filter controls already showing the chosen values.

**Why this priority**: Public pages are what players and fans actually share in chats; this is the core value of the feature.

**Independent Test**: Open `/roster?search=gom&positionFilter=DEF` in a fresh browser. The search box shows "gom", the position select shows the defender option, and only matching players are listed on first paint.

**Acceptance Scenarios**:

1. **Given** a visitor on `/roster`, **When** they type in the search box, **Then** the URL gains `search=<text>` without adding a history entry per keystroke.
2. **Given** a link with filter params, **When** it is opened directly (full page load), **Then** the controls show those values and the list is already filtered, with no flash of the unfiltered list.
3. **Given** `/schedule`, **When** the visitor picks a rival and the "Próximos" tab, **Then** the URL reflects both and reopening it restores both.
4. **Given** a filter set to its "all" option (for example rival "Todos"), **When** the visitor selects it, **Then** that param disappears from the URL.
6. **Given** a signed-out visitor on `/roster` with no params, **When** the page loads, **Then** the status control shows "Activos" and only active players are listed; choosing "Todos" writes `statusFilter=ALL` and "Inactivos" writes `statusFilter=INACTIVE`. A **signed-in** user on `/roster` with no params sees "Todos"; "Activos"/"Inactivos" write `ACTIVE`/`INACTIVE`, "Todos" removes the param, and `statusFilter=ALL` is removed from the URL. The control is available to everyone.
5. **Given** a filtered page, **When** the visitor uses browser back/forward, **Then** the controls and list follow the URL.

---

### User Story 2 - Share a filtered admin list (Priority: P1)

An Admin or Editor filters `/admin/players` or `/admin/games` (search, status, position, result, rival) and sends the link to a colleague. The colleague opens it, signs in if needed, and lands on the same filtered view.

**Why this priority**: Admins routinely hand over "look at these games/players" context; losing filters on reload or login is the main pain.

**Independent Test**: While signed out, open `/admin/players?statusFilter=INACTIVE&search=ana`. Sign in. The page appears with inactive players filtered by "ana" and the controls populated.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor, **When** they open any `/admin/*` URL with filter params, **Then** they are asked to sign in and, after signing in, are returned to the same URL with params intact; no admin data is visible before sign-in.
2. **Given** `/admin/players`, **When** the Admin changes search, status or position, **Then** the URL updates and a reload keeps the same view.
3. **Given** `/admin/games`, **When** the URL carries `status`, `result` and `opponentTeamId`, **Then** controls and list match on first render and stay in sync as the Admin edits them.
4. **Given** `/admin/users/pending-approvals`, **When** search, paging and orphan-search values change, **Then** they remain in the URL and restore on reload (existing behaviour preserved).

---

### User Story 3 - Consistent behaviour across every filtered page (Priority: P2)

Whatever page the user is on, filters behave the same way: same param naming, same "all removes the param" rule, same handling of bad values. Existing pages that already use query params (statistics pages, player year, pending approvals) behave identically to newly converted ones.

**Why this priority**: Predictability and maintainability; prevents each page from inventing its own rules.

**Independent Test**: Go through the page inventory table below; every row passes the same checklist (populate on load, sync both ways, omit default/all, tolerate invalid value).

**Acceptance Scenarios**:

1. **Given** any filter whose value equals its default or "all", **When** it is set, **Then** no param for it appears in the URL.
2. **Given** a URL with an unknown or invalid value (`?positionFilter=banana`), **When** the page loads, **Then** the filter falls back to its default, the page still renders, and the invalid param is dropped from the URL.
3. **Given** a URL with unrelated params (for example `redirect`, `page`), **When** a filter changes, **Then** unrelated params are preserved.
4. **Given** a filter that is restricted to some users (none today; the roster status filter is open to everyone), **When** a viewer without access opens a link containing it, **Then** the param is ignored and the default applies.

---

### User Story 4 - Sortable admin tables remember their sort (Priority: P3)

On admin teams, playgrounds and tournaments, the active column sort is part of the URL so a shared link shows the same order.

**Why this priority**: Sorting is a view setting, not a filter; useful but lower value. May be deferred if the inventory shows the table sort is trivial to leave out.

**Independent Test**: Sort tournaments by start date descending, copy the URL, open it in another tab; the same order is shown.

**Acceptance Scenarios**:

1. **Given** an admin table, **When** a column sort is applied, **Then** the URL carries the sort and restores it on reload.
2. **Given** the default sort, **When** it is active, **Then** no sort param appears.

**Delivery note (sort spike)**: only admin tournaments has a user-selectable sort (`sortableHeader` header buttons); admin teams and playgrounds sort by one fixed column with no header control, so there is nothing to share and they are unchanged. Tournaments uses `?sort=<column>&order=asc|desc`, and the default (start date, descending) is omitted.

---

### Edge Cases

- A param is repeated (`?search=a&search=b`): the first value wins.
- Very long or special-character search text (spaces, accents, `&`, `#`): round-trips correctly through the URL.
- A param references an entity that no longer exists (rival or tournament id): falls back to "all" and the URL is cleaned.
- Search text with only whitespace: treated as empty; param removed.
- Changing a filter resets pagination to page 1 where the page has paging.
- Filters whose options load asynchronously (rivals, tournaments): the URL value is held until options arrive, not discarded prematurely.
- Statistics pages keep working with their existing param names; no link already shared with them breaks.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The team MUST produce an inventory of every public and admin page that shows filter controls (search, select, dropdown, toggle, filter button/tab), recorded in this spec's inventory table with each control's param name.
- **FR-002**: Every filter control in the inventory MUST be represented in the URL query string, using the control's field id as the param name.
- **FR-003**: When a supported param is present at first render (including server-rendered loads), the matching control MUST show that value and the visible data MUST already reflect it.
- **FR-004**: Changing a control MUST update the URL, and changing the URL (back/forward, edited link) MUST update the control, so both stay in sync.
- **FR-005**: Text search changes MUST NOT create one history entry per keystroke and MUST be debounced consistently with existing search behaviour; discrete selections (select, toggle, tabs) MAY create history entries.
- **FR-006**: Selecting a filter's "all" option, clearing a text field, or choosing a filter's default MUST remove its param from the URL.
- **FR-007**: Invalid or unknown values MUST fall back to the filter's default without errors, and the offending param MUST be removed from the URL.
- **FR-008**: Params not owned by the page's filters MUST be preserved when filters change.
- **FR-009**: Admin URLs MUST remain protected: visitors who are not signed in MUST NOT see admin content, MUST be sent to sign in, and MUST be returned to the full original URL including filter params afterwards.
- **FR-010**: Role-restricted filters MUST be ignored from the URL when the viewer lacks permission. No filter is restricted today; the roster status dropdown is available to everyone. The roster status default depends on the viewer: `ACTIVE` when signed out, "all" when signed in.
- **FR-011**: Filter behaviour MUST be implemented once and reused by all pages (existing statistics, player-year and pending-approvals logic migrated onto it) so rules are identical everywhere.
- **FR-012**: Existing shared URLs for statistics pages, `/players/[id]?year=`, `/admin/games?status=...` and pending-approvals MUST keep working unchanged.
- **FR-013**: All user-visible text added or touched MUST go through the i18n catalogue; public UI MUST keep following the sheet design system.
- **FR-014**: Where a table has a user-selectable sort, the sort SHOULD be URL-represented under the same rules (see User Story 4).
- **FR-015**: Behaviour MUST be covered by automated tests: unit tests for the shared filter logic and e2e tests of at least one shareable-link flow on a public page and one admin page.
- **FR-016**: Every filter URL read and write MUST go through `useQueryParams`; no component, page or other composable may read or mutate the route query directly.
- **FR-017**: A filter's "all" option removes its param whenever "all" is the filter's default: an absent param shows "all", selecting "all" removes the param, and an incoming param equal to "all" is removed from the URL. Only when the default is not "all" (roster status for signed-out visitors, default `ACTIVE`) is "all" written explicitly (`statusFilter=ALL`), since otherwise the default would win.
- **FR-018**: Navigation entry points to a filtered page (home links, header navigation, back buttons) MAY carry a hard-coded param for a chosen starting view. The roster entry points are plain `/roster`: the viewer-dependent default gives signed-out visitors "Activos" and signed-in users "Todos".

### Page Inventory *(final)*

| Page | Params (control id = param name) | Notes |
|------|----------------------------------|-------|
| `/roster` (public) | `search`, `positionFilter`, `statusFilter` | Status default is `ACTIVE` signed out and "all" signed in; "all" is written as `ALL` only when it is not the default |
| `/schedule` (public) | `view` (`all`/`upcoming`/`past`), `opponentFilter` | |
| `/tournaments` (public) | `formatFilter` | |
| `/players/[id]` (public) | `year` | |
| `/statistics/*` (private) | `year`, `tournament`, `rivalId`, `playerId`, `playerStatus`, `playerSearch`, `playgroundId` | Same names as before, now on `useUrlFilter`; client-only fetch with loading state |
| `/admin/players` | `search`, `statusFilter`, `posFilter` | |
| `/admin/games` | `status`, `result`, `opponentTeamId` | Now written back to the URL |
| `/admin/users/pending-approvals` | `search`, `page`, `limit`, `orphanSearch` | Search is live (debounced); `page` resets with search |
| `/admin/tournaments` | `sort`, `order` | Only table with a user-selectable sort; teams and playgrounds have a fixed sort |

### Key Entities

- **Filter definition**: a named, page-level filter with an id (also its param name), a default value (which may depend on the viewer), an optional "all" value, a set of allowed values (or free text), and optional visibility rule (for example signed-in only).
- **Filtered view link**: a page URL plus the query string produced by the active, non-default filters; the unit users share.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of pages in the inventory open from a copied link showing the same filter values and the same results as the original view.
- **SC-002**: On a full-page load of a filtered link, no unfiltered results are visible at any moment (no flash of unfiltered content). Server-rendered pages satisfy this with data already filtered in the HTML; private statistics pages fetch on the client (their sign-in lives in the browser), so they show their loading state until the first request, which already carries the URL filters, returns.
- **SC-003**: Reloading any filtered page preserves the view in 100% of inventory pages.
- **SC-004**: A signed-out visitor opening a filtered admin link, then signing in, lands on the identical filtered view in a single step.
- **SC-005**: Zero previously shared statistics, player-year or admin-games links stop working.
- **SC-006**: Typing a 10-character search adds at most one history entry.
- **SC-007**: Every inventory page passes the same four checks (populate on load, two-way sync, default/"all" omitted, invalid value tolerated) in automated tests.

## Assumptions

- Param names equal control ids; where an existing page already uses a different name (`status`, `opponentTeamId` on admin games, statistics params), the existing name is kept to avoid breaking shared links and the id is aligned only where no link exists yet.
- Pagination values (`page`, `limit`) count as view state and follow the same rules where a page already has them.
- The existing login redirect mechanism (`redirect` param) is reused for returning to the filtered admin URL; it may need to preserve the query string.
- Filters inside forms that create or edit records (entity selects in edit forms, participant pickers, role selectors) are data inputs, not list filters, and are out of scope.
- Modal-local searches (orphan player search aside, which already has a param) are out of scope.
- Admin pages' user-facing strings are not yet fully on i18n; only strings added or touched by this feature must be.
