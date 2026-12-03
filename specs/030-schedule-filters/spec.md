# Feature Specification: Schedule Result Count and Year Filters

**Feature Branch**: `feat/030-schedule-filters`

**Created**: 2026-12-03

**Status**: Implemented

**Input**: User description: "Add filters to the schedule page, where we currently list a hardcoded max of 50 games. Put this value into a dropdown next to the Rival select, with options 25, 50, 100, Todos. Each selected option passes a query param to the API request (the existing `limit` param, per the `page`/`limit` naming rule in AGENTS.md): a numeric value returns at most that many records, and when the param is absent or empty, all records are returned. Also introduce a year select and a `year` API query param that filters results the same way. Include 'Todos' as an option."

> Numbering note: the former spec 030 (`add-eslint-monorepo`) was renumbered to `037-add-eslint-monorepo` to free this number.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose how many games the schedule shows (Priority: P1)

A visitor opens the public schedule and sees only the 50 most relevant games per section, with no way to see more. Next to the "Rival" select there is now a "Cantidad" dropdown with 25, 50, 100 and "Todos". Picking a value reloads the lists with at most that many games per section; picking "Todos" lists every game.

**Why this priority**: The hardcoded cap hides older history from fans and admins; removing it is the core request.

**Independent Test**: Open `/schedule`, choose "Todos", and confirm the number of listed games matches the total number of games in the database; choose "25" and confirm no section lists more than 25.

**Acceptance Scenarios**:

1. **Given** a visitor opens `/schedule` with no params, **When** the page loads, **Then** the count dropdown shows "50" (today's behaviour) and each section lists at most 50 games.
2. **Given** the visitor picks 25, 50 or 100, **When** the lists reload, **Then** each section lists at most that many games and the request carries `limit=<n>`.
3. **Given** the visitor picks "Todos", **When** the lists reload, **Then** every matching game is listed and the request carries no `limit` value (absent or empty).
4. **Given** a section holds more games than the selected cap, **When** it renders, **Then** the existing "limit reached" note is shown with the selected number; with "Todos" the note never appears.
5. **Given** a count is chosen, **When** the visitor also changes the rival or the view tab, **Then** the count is kept.

---

### User Story 2 - Filter the schedule by year (Priority: P1)

A visitor wants to see only the games of one season. A year dropdown ("Año") sits in the same filter bar with "Todos" plus every year that has games. Picking a year lists only games dated in that calendar year.

**Why this priority**: With "Todos" now possible, the lists can get long; year is the natural way to narrow them.

**Independent Test**: Open `/schedule`, choose 2025 and confirm every listed game is dated in 2025 and the request carries `year=2025`; choose "Todos" and confirm games from several years appear.

**Acceptance Scenarios**:

1. **Given** the schedule loads, **When** the year dropdown is rendered, **Then** it offers "Todos" first, followed by the years that have games, newest first.
2. **Given** the visitor picks a year, **When** the lists reload, **Then** only games dated in that year are shown in both "Próximos" and "Jugados" sections, and the request carries `year=<yyyy>`.
3. **Given** the visitor picks "Todos", **When** the lists reload, **Then** the request carries no `year` value and games of every year are shown.
4. **Given** year and rival are both chosen, **When** the lists reload, **Then** only games matching both are shown.
5. **Given** a listed year with no games for the chosen rival, **When** the lists reload, **Then** the existing "no games match" message is shown.

---

### User Story 3 - Games API supports a count cap and a year filter (Priority: P1)

The games list endpoint accepts an optional `limit` and an optional `year`. A numeric `limit` caps the number of returned games; when it is absent or empty there is no cap and all matching games are returned. `year` restricts results to games dated in that calendar year; absent or empty means all years.

**Why this priority**: Both frontend filters depend on it, and it is independently testable.

**Independent Test**: Call `GET /api/v1/games?status=COMPLETED&limit=25` and get 25 games; call it with no `limit` and get all completed games; add `year=2025` and get only 2025 games.

**Acceptance Scenarios**:

1. **Given** `limit=25`, **When** the endpoint is called, **Then** at most 25 games are returned (the most recent first, matching today's ordering).
2. **Given** `limit` is missing or sent empty (`limit=`), **When** the endpoint is called, **Then** all matching games are returned with no cap.
3. **Given** `year=2025`, **When** the endpoint is called, **Then** only games whose date falls between 1 Jan and 31 Dec 2025 are returned.
4. **Given** `year` is missing or empty, **When** the endpoint is called, **Then** no year restriction applies.
5. **Given** a non-numeric, zero or negative `limit`, or a `year` that is not a plausible 4-digit year, **When** the endpoint is called, **Then** it answers with the standard validation error (`success: false`, `statusCode: 400`).
6. **Given** existing callers that already send an explicit `limit` (admin games list, tournament page, home page), **When** they call the endpoint, **Then** their results are unchanged; `page` keeps working together with `limit`.
7. **Given** a `limit` above today's ceiling (100 in the model, 500 in validation), **When** the endpoint is called, **Then** the number is honoured for the games list so "Todos"-style requests are not silently truncated.

---

### User Story 4 - Shareable filter links (Priority: P2)

The new filters follow the URL-synced filter rules of spec 024: a visitor can copy `/schedule?year=2025&limit=100&opponentFilter=<id>` and anyone opening it sees the same controls and lists.

**Why this priority**: Consistency with every other filtered page; not required for the filters to work.

**Independent Test**: Open `/schedule?year=2025&limit=ALL` in a fresh browser; the year shows 2025, the count shows "Todos", and the list is already filtered on first paint.

**Acceptance Scenarios**:

1. **Given** a link with `year` and `limit`, **When** opened directly, **Then** the controls show those values and the lists match without a flash of unfiltered data.
2. **Given** the year is "Todos" or the count is the default (50), **When** it is selected, **Then** its param is omitted from the URL; the count "Todos" is written as `limit=ALL` because it differs from the default.
3. **Given** `?year=banana` or `?limit=7`, **When** the page loads, **Then** the control falls back to its default and the invalid param is dropped from the URL.
4. **Given** the visitor uses browser back/forward, **When** the URL changes, **Then** controls and lists follow it.

---

### Edge Cases

- A year offered in the dropdown has only cancelled games: the "Próximos" section may be empty while "Jugados" is too; the standard empty message applies.
- Choosing "Todos" for count on a very large dataset: lists remain grouped by month; no pagination is added (out of scope).
- A `year` in the URL that is not in the available-years list (no games that year): treated like any invalid value (spec 024): the control falls back to "Todos" and the param is dropped from the URL. Years that do have games, including future scheduled ones, are always in the list.
- `limit` larger than the number of games: all games are returned and the "limit reached" note is hidden.
- The cap applies per section request (scheduled, cancelled, completed) as it does today with the fixed 50.
- Year boundaries use the UTC calendar year, the same basis the existing statistics years use, so the dropdown and the filter always agree (a game late on 31 Dec local time can fall in the next UTC year).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The schedule page MUST show a count dropdown next to the "Rival" select with the options 25, 50, 100 and "Todos", defaulting to 50.
- **FR-002**: The schedule page MUST show a year dropdown ("Año") in the same filter bar, with "Todos" as the first option followed by every year that has games, newest first.
- **FR-003**: The hardcoded limit of 50 MUST be removed from the schedule page; the selected count drives every games request and the "limit reached" note.
- **FR-004**: Selecting a numeric count MUST send `limit=<n>` to the games API; selecting "Todos" MUST send no `limit` value.
- **FR-005**: Selecting a year MUST send `year=<yyyy>` to the games API; selecting "Todos" MUST send no `year` value.
- **FR-006**: The games API MUST accept an optional `limit` (positive integer), reusing the existing pagination param name (AGENTS.md: pagination params are always `page` and `limit`). Absent or empty means no cap (all matching games), replacing the previous default of 20 for this endpoint.
- **FR-007**: The games API MUST accept an optional `year` (4-digit integer) and return only games dated within that calendar year; absent or empty means no restriction. It MUST combine with existing filters (`status`, `opponentTeamId`, `result`, `dateFrom`/`dateTo`).
- **FR-008**: The games API MUST reject invalid `limit` or `year` values with the standard validation error response.
- **FR-009**: `page` MUST keep working with `limit`. Every existing caller of the games list that relied on the old default of 20 MUST be updated to send an explicit `limit`, so its results do not change.
- **FR-014**: A public games-years endpoint (`GET /api/v1/games/years`) MUST return the distinct years of every game regardless of status (scheduled, completed, cancelled), including future years, de-duplicated and sorted newest first. `GET /api/v1/statistics/years` MUST stay unchanged (completed games only) so statistics year dropdowns never list a year without results.
- **FR-015**: `AGENTS.md` MUST state that pagination and result-count params are always named `page` and `limit` (done with this spec).
- **FR-010**: Both filters MUST be URL-synced per spec 024, using the control ids `limit` and `year` as URL param names, omitting default/"all" values, and dropping invalid values.
- **FR-011**: Changing either filter MUST reload the lists, keep the other filters (rival, view tab), and keep the page usable while loading (existing dimmed-list behaviour).
- **FR-012**: All new user-visible strings (labels "Cantidad" and "Año", the "Todos" option, updated limit notes) MUST come from `es.json` via `t()`.
- **FR-013**: The schedule year dropdown MUST be fed by the games-years endpoint (FR-014), not by a hardcoded list and not by the statistics years endpoint.

### Key Entities *(include if feature involves data)*

- **Game**: existing entity; its date determines year membership. No schema change.
- **Schedule filters**: the visitor's current rival, year, count and view tab, held in the page URL.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor can list the complete game history (any number of games) from `/schedule` in two interactions or fewer (open the count dropdown, pick "Todos").
- **SC-002**: With a year selected, 100% of the listed games are dated in that year.
- **SC-003**: With a numeric count selected, no section ever lists more games than the selected number.
- **SC-004**: A filtered schedule link reproduces the same controls and list for another visitor on first load in 100% of tested cases.
- **SC-005**: With the default selection (count 50, year "Todos"), the schedule shows the same games it does today.

## Assumptions

- The default count stays 50 so the page looks the same until a visitor changes it.
- The cap reuses the existing `limit` param (no new `maxCount`). The only behaviour change is that an absent or empty `limit` on the games list now means "no cap" instead of 20, and the 100/500 ceiling is lifted for this endpoint. Existing callers all send an explicit `limit` today (admin 100, tournament 100, home 5/other), so this is verified and migrated in the plan.
- "Todos" for count is represented in the URL as `limit=ALL` since 50 is the default and cannot also mean "all"; the API itself receives no `limit`.
- Year filtering uses the game's date, and the schedule's available years come from a new games-years endpoint, separate from `/statistics/years`, which keeps listing only years with completed games and is not modified.
- The year select is a reusable component (`YearSelect`) that can later replace the year selects on statistics pages; migrating those is out of scope.
- No pagination or infinite scroll is added; "Todos" renders everything.
- The public schedule remains accessible to everyone, as today.
