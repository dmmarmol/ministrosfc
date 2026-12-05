# Feature Specification: Admin Player Edit with Games Played

**Feature Branch**: `039-admin-games-played-by-player`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Update the admin player edit page with a list of the games the player has taken part in (position and stats editable per game), move Cancelar and Guardá los cambios to the top right and save everything with that one button, as the game create/edit view does. Also fix the admin players list, whose status filter says 'Todos los estados' on first load while only ACTIVE players are shown."

## Clarifications

### Session 2026-12-04

- Q: Which games appear in the list: only confirmed attendance, or every linked game? → A: Only games where the player's attendance is confirmed; pending and declined sign-ups are hidden.
- Q: When "Cantidad" limits the list, which games show and in what order? → A: The most recent N games; displayed newest first by default, with an extra dropdown to switch between newest first and oldest first (this replaces the earlier oldest-first request).
- Q: How is the games list paged? → A: With the same "Cantidad" dropdown used on the public schedule page, placed inside the right-hand white box in a filters-style heading area above the list.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See every game a player has played (Priority: P1)

An admin or editor opens a player's edit page and sees, next to the player's details, a list of the games the player took part in, newest first by default. Each row shows the game (a link to that game), the position the player played in that game, and the player's goals, assists, yellow cards and red cards for it.

**Why this priority**: It is the core of the request: today the only way to review a player's history is to open every game one by one. It delivers value on its own, even read-only.

**Independent Test**: Open the edit page of a player with several games. The list shows one row per game, newest first, each with a working link, the position and the four stats.

**Acceptance Scenarios**:

1. **Given** a player who took part in 5 games, **When** the admin opens the player's edit page, **Then** 5 rows are listed from the newest game to the oldest, each with a link to its game, the position played, goals, assists, yellow cards and red cards.
2. **Given** the edit page on a large screen, **When** it loads, **Then** the games list is a column on the right of the player form.
3. **Given** the edit page on a small screen, **When** it loads, **Then** the games list appears below the player form.
4. **Given** a row in the list, **When** the admin selects the game link, **Then** the admin goes to that game.
5. **Given** a player with no confirmed games, **When** the edit page loads, **Then** the list shows an empty message instead of rows.
   - **Given** a game where the player's sign-up is pending or declined, **When** the page loads, **Then** that game is not listed.
6. **Given** the player creation page, **When** it loads, **Then** no games list is shown.
7. **Given** the games list in its white box, **When** it loads, **Then** a heading area above the rows holds the same "Cantidad" dropdown used on the public schedule page, with the same options and default.
8. **Given** a player with more games than the chosen "Cantidad", **When** the admin picks a larger value or "Todos", **Then** more rows are listed, always the most recent games first chosen, in the current sort order.
9. **Given** the games list heading area, **When** the admin switches the sort dropdown between newest first and oldest first, **Then** the rows are reordered by game date without discarding pending edits, and the same games stay selected.

---

### User Story 2 - Edit a player's position and stats per game from the player page (Priority: P1)

From the same list, the admin changes the position the player played in a game (using the same position dropdown used elsewhere) and corrects that game's goals, assists, yellow cards and red cards.

**Why this priority**: The user asked for stats to be changeable from this view; it removes the need to open each game to fix a number.

**Independent Test**: Change a position and a stat in one row, save, reopen the page and the game: both show the new values.

**Acceptance Scenarios**:

1. **Given** a row in the list, **When** the admin picks another position in its dropdown, **Then** the row shows the new position as a pending change.
2. **Given** a row in the list, **When** the admin changes goals, assists, yellow cards or red cards, **Then** the new value is shown as a pending change.
3. **Given** a stat field, **When** the admin enters a negative number, a decimal or leaves it empty, **Then** the value is rejected or corrected to a whole number of 0 or more, and the admin cannot save an invalid value.
4. **Given** pending changes in several rows, **When** the admin saves, **Then** every changed game is updated and the other games are left as they were.

---

### User Story 3 - Save the whole page with one button at the top right (Priority: P1)

The Cancelar and Guardá los cambios buttons move to the top right of the page, on the title row, like the game create/edit page. Nothing is stored until the admin presses Guardá los cambios; that single action saves the player's details and every change in the games list. Cancelar discards everything. The Eliminar button stays where it is today.

**Why this priority**: Mixed behavior (some edits saved instantly, some on submit) would be confusing and could lose or half-apply changes.

**Independent Test**: Edit a player field and a game stat, press Cancelar: nothing changed. Repeat and press Guardá los cambios: both changes are stored.

**Acceptance Scenarios**:

1. **Given** the player edit page, **When** it loads, **Then** Cancelar and Guardá los cambios are at the top right of the title row and are no longer at the bottom of the form.
2. **Given** edits to the player details and to game rows, **When** the admin presses Guardá los cambios, **Then** all of them are stored together and the admin returns to the page they came from.
3. **Given** unsaved edits, **When** the admin presses Cancelar, **Then** none are stored.
4. **Given** the save fails (for example the connection drops), **When** the error shows, **Then** every edit stays on screen so the admin can retry, and nothing is reported as saved that was not.
5. **Given** the save is in progress, **When** the admin looks at the button, **Then** it shows a saving state and cannot be pressed twice.
6. **Given** an admin, **When** the page loads, **Then** Eliminar is still shown where it is today and works as before; an editor who is not an admin does not see it.

---

### User Story 4 - The player list status filter shows what it filters (Priority: P2)

On the admin players list, the status filter reads "Todos los estados" when the page first opens, yet only ACTIVE players are listed. The list and the filter must agree: if the filter says all statuses, active and inactive players are listed.

**Why this priority**: It is a visible bug that makes inactive players look missing, but it is independent of the player page and smaller in scope.

**Independent Test**: Open the players list with no filter in the address. Inactive players appear in the list together with active ones and the filter reads "Todos los estados".

**Acceptance Scenarios**:

1. **Given** the players list opened with no status filter, **When** it loads, **Then** the filter reads "Todos los estados" and both ACTIVE and INACTIVE players are listed.
2. **Given** the filter set to Activos or Inactivos, **When** the list loads, **Then** only players of that status are listed, also after a page reload or a shared link.
3. **Given** the filter changed from one value to another and back to all, **When** the list refreshes, **Then** all players are listed again.

---

### Edge Cases

- A player with many games (hundreds): the list is limited by the "Cantidad" dropdown and every game can be reached by choosing "Todos".
- The admin edits a row, then changes "Cantidad" so that row is no longer listed: the pending edit is kept and still saved with Guardá los cambios.
- A game date is shared by two games: their order is stable and the same on every load.
- A game was deleted or the player was removed from it elsewhere while the page was open: saving must not silently recreate it; the admin sees a clear error and keeps their edits.
- A game that is not played yet (for example scheduled or cancelled): it is shown with its status, and the admin can still correct the position; stats follow the same rules as in the game edit page.
- Invalid stat (negative, decimal, empty, very large): not saved, with a message on the row.
- Leaving the page with unsaved edits: the admin is not left believing they were saved.
- The player has no default position: rows still show and accept a position for that game.
- Inactive players and guest players: the games list works the same for them.
- The page is opened by an editor (not an admin): the list and all editing work, only Eliminar is hidden.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The player edit page MUST show a list of every game in which the player's attendance is confirmed, sorted by game date, newest first by default. Games where the player's sign-up is pending or declined MUST NOT be listed.
- **FR-002**: Each row MUST show a link to the game (the admin game page), the position the player played in that game, and the player's goals, assists, yellow cards and red cards in that game.
- **FR-003**: On large screens the list MUST be a column to the right of the player form; on smaller screens it MUST be below the form.
- **FR-004**: The list MUST NOT appear on the player creation page.
- **FR-004a**: The list MUST sit in a white box in the right-hand column, with a filters-style heading area above the rows that holds the "Cantidad" dropdown used on the public schedule page (same options and default). That dropdown MUST control how many games are listed, and changing it MUST NOT discard pending edits in the list.
- **FR-004b**: The heading area MUST also hold a sort dropdown with two options, newest first (default) and oldest first. The "Cantidad" limit MUST always select the most recent games; the sort dropdown only changes the order in which those games are displayed. Changing it MUST NOT discard pending edits.
- **FR-005**: The position of each row MUST be chosen with the same position dropdown used elsewhere in the admin area.
- **FR-006**: Goals, assists, yellow cards and red cards of each row MUST be editable, accepting only whole numbers of 0 or more.
- **FR-007**: Cancelar and Guardá los cambios MUST be at the top right of the page's title row, in the same arrangement as the game create/edit page, and MUST NOT remain at the bottom of the form.
- **FR-008**: Nothing MUST be stored until Guardá los cambios is pressed; pressing it MUST store the player's details and all changed game rows as one action.
- **FR-009**: Cancelar MUST discard all pending edits without storing anything.
- **FR-010**: If saving fails, the system MUST keep every edit on screen, show an error and MUST NOT leave part of the changes stored without telling the admin.
- **FR-011**: While saving, the save button MUST show a saving state and MUST NOT allow a second submit.
- **FR-012**: The Eliminar button MUST stay where it is today with its current behavior and visibility (admins only).
- **FR-013**: Only games whose values were changed MUST be updated; games left untouched MUST NOT be modified.
- **FR-014**: Changes made here MUST show in the game's own edit page and in the player and team statistics exactly as if they had been made on the game page.
- **FR-015**: The page MUST show an empty message when the player has no games.
- **FR-016**: Access MUST stay limited to editors and admins, as the player edit page is today. Only admins change the player's own details; editors see them read-only and can edit game rows, with the same game-status limits as the game page (no changes to games in progress or finished, except by admins).
- **FR-017**: With no status filter chosen, the admin players list MUST list players of every status, and the filter MUST read "Todos los estados".
- **FR-018**: With the status filter set to Activos or Inactivos, the list MUST show only players of that status, on first load, after a reload and from a shared link.
- **FR-019**: Every visible text added by this feature MUST be in Spanish, like the rest of the site.

### Key Entities

- **Player**: The person being edited: name, nickname, default position, jersey number, date of birth, status and photo.
- **Game**: A match with a date, an opponent and a status; opened from the link in each row.
- **Game participation**: The link between a player and a game: the position played in that game and the goals, assists, yellow cards and red cards recorded for it. One row of the new list is one participation with confirmed attendance.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin can review all of a player's games, with position and stats, from one page in under 10 seconds, without opening any game.
- **SC-002**: An admin can correct one stat in one past game and save it in under 30 seconds from opening the player page.
- **SC-003**: 100% of edits made on the player page, once saved, are shown identically on the game's edit page and in the statistics.
- **SC-004**: 0 cases of changes stored without the admin pressing Guardá los cambios, and 0 cases of a failed save losing the admin's on-screen edits.
- **SC-005**: Opening the players list with no filter shows 100% of players of every status, and the visible filter label always matches the statuses listed.
- **SC-006**: Cancelar and Guardá los cambios are in the same place on the player edit page and the game edit page, so an admin who knows one finds the other without help.

## Assumptions

- The games list covers every game in which the player's attendance is confirmed, whatever the game's status, limited by the "Cantidad" dropdown (the same control, options and default as the public schedule page).
- The "participation" stats edited here are the same data the game edit page edits; saving here follows the same validation rules as that page (whole numbers of 0 or more).
- Confirmation status, starter flag and minutes are out of scope; only position and the four stats are editable from the player page.
- The returning behavior after saving or cancelling is the same as today (back to the page the admin came from, defaulting to the players list).
- The Eliminar button is unchanged and is not part of the single-save behavior.
- The status filter fix concerns the admin players list only; the public site and the filter's other options are unchanged.
- Existing roles apply: editors and admins can use the page, only admins can delete or change the player's details. Leaving the page with unsaved edits has no warning (out of scope).
