# Feature Specification: Game Player Dropdown Shows Every Player

**Feature Branch**: `develop` (no dedicated branch; spec directory `027-fix-game-player-dropdown`)

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "There's a new bug in the admin/games/{gameid} page where a user tries to add players to a game, and the players dropdown is not displaying the full list of players. Apparently only the active ones. The Dropdown should display every player. Create a PlayerDropdown (if not exist) and replicate a similar structure than the PositionSelect where a Player name is displayed next to their position (rendered in a position label)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin can pick any player when adding to a game (Priority: P1)

An admin opens a game in the admin area and uses the "Anotar jugador" control to add a player. The list of choosable players must contain every player in the club, regardless of whether the player is currently marked active or inactive. Players already in the game are not offered again.

**Why this priority**: This is the reported bug. Today inactive players cannot be added, so an admin cannot record a game for someone who has been marked inactive (for example a returning or occasional player, or when recording a past game).

**Independent Test**: With at least one active and one inactive player not yet in a game, open the game's admin page, open the player dropdown and confirm both appear and either can be added.

**Acceptance Scenarios**:

1. **Given** the club has active and inactive players, **When** the admin opens the player dropdown on a game, **Then** both active and inactive players are listed.
2. **Given** an inactive player not in the game, **When** the admin selects them, **Then** they are added as a participant like any other player.
3. **Given** a player already participating in the game, **When** the admin opens the dropdown, **Then** that player is not listed.
4. **Given** the game is full, **When** the admin views the control, **Then** it stays disabled with the existing "cupo máximo" message.
5. **Given** the dropdown is open, **When** the admin types part of a name, **Then** the list is filtered by that text.

---

### User Story 2 - Each player is shown with their status (Priority: P2)

In the player dropdown, every option shows the player's name on the left and the player's status label (Activo / Inactivo) at the far right, using the same status badge used elsewhere in the admin area. No position label is shown in this dropdown. Players without a known status show only their name.

**Why this priority**: Now that inactive players are listed (Story 1), the admin needs to tell at a glance who is active and who is not. It depends on Story 1 only for the full list, so it is lower priority.

**Independent Test**: Open the dropdown and confirm each option shows the name at the left and the status badge at the right edge, and that no position label appears.

**Acceptance Scenarios**:

1. **Given** an active and an inactive player, **When** the dropdown lists them, **Then** each name is at the left and its status badge at the far right.
2. **Given** a player with no known status, **When** the dropdown lists them, **Then** only the name is shown.
3. **Given** a player is selected, **When** the dropdown is closed, **Then** the field shows only the selected name.

---

### User Story 3 - Reusable player dropdown (Priority: P3)

The name-plus-position dropdown is a reusable component, not inline markup, so other player pickers can adopt it later. The add-to-game control uses it.

**Why this priority**: Maintainability only; no extra user-visible behaviour.

**Independent Test**: The add-to-game control renders through the shared component and behaves identically to Story 1 and 2.

**Acceptance Scenarios**:

1. **Given** the shared player dropdown, **When** supplied a list of players, **Then** it renders names with position labels and emits the chosen player.

---

### User Story 4 - Position dropdown on each signed-up player row shows its labels (Priority: P2)

On the admin game page, each signed-up player row has a position dropdown. Today its options do not render the position label properly. Every option (and the closed field showing the current position) must show the position label with its readable name, as the position dropdown is meant to look.

**Why this priority**: It is a visible defect on the same page and the same visual language as Story 2.

**Independent Test**: Open a game with participants, open a row's position dropdown and confirm every option shows its position label and name.

**Acceptance Scenarios**:

1. **Given** a participant row, **When** the admin opens its position dropdown, **Then** every option shows the position label next to the readable position name.
2. **Given** a participant with a position, **When** the dropdown is closed, **Then** the field shows that position's label and name.
3. **Given** the admin picks another position, **When** it saves, **Then** the row shows the new position with its label, and other consumers of the position dropdown look the same as before or better.

---

### Edge Cases

- A club with more players than a single request returns: the list must still contain every player, not a truncated page.
- Two players with the same name: both listed, distinguishable by their position label or ordering.
- Player with several positions across games: the player's current/default position is the one shown.
- No available players (everyone is already in the game): the dropdown shows an empty state instead of looking broken.
- Loading or failed fetch: the dropdown does not show a partial list silently; it shows a loading state or an error message.
- Other screens that intentionally list only active players (statistics filters, roster default) keep their current behaviour.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The add-player control on the admin game page MUST list every player (active and inactive) who is not already a participant of that game.
- **FR-002**: The list MUST NOT be truncated: all players are available regardless of how many exist.
- **FR-003**: Selecting any listed player MUST add them to the game, with the same behaviour as today (including the optional per-game position and the full-game rules).
- **FR-004**: The dropdown MUST support searching by name.
- **FR-005**: Each option of the player dropdown MUST show the player's name at the left and the player's status badge at the far right, with no position label; players without a status MUST show the name only, and the closed field MUST show only the selected name.
- **FR-006**: The options MUST be sorted alphabetically by name.
- **FR-007**: The selected player's name MUST be shown in the closed field.
- **FR-008**: The dropdown MUST be a reusable component usable by other player pickers: placed without a list, it loads the club's players itself and can hide chosen players; the add-to-game control and the "Invitado por" field of the player form both use it, with no player-loading code of their own.
- **FR-009**: All user-visible text MUST go through the app's Spanish translations.
- **FR-010**: Screens other than the add-to-game control MUST keep their existing player filtering.
- **FR-011**: Each option of the position dropdown on a signed-up player row, and its closed field, MUST render the position label with the readable position name.
- **FR-012**: While players load the dropdown MUST show a loading state, and if loading fails it MUST show an error message instead of a partial list.
- **FR-013**: The menus of the player and position dropdowns MUST use the site's typography (same family and size as the form fields), and the position label and the name MUST be vertically centered on each other in every option and in the closed field.
- **FR-014**: The position dropdown in each signed-up player row MUST fill the whole width of its table column.

### Key Entities

- **Player**: A club member who can appear in games. Attributes relevant here: full name and status (active or inactive).
- **Game participant**: A player's appearance in a specific game; a player can be a participant only once per game.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of players in the club, active or inactive, not yet in the game appear in the dropdown.
- **SC-002**: An admin can add a previously inactive player to a game in the same number of steps as an active one.
- **SC-003**: Every player dropdown option displays its status badge at the far right of the name.
- **SC-004**: An admin can find a specific player by typing part of their name and see the match within one second (checked manually).
- **SC-005**: 100% of position options on signed-up player rows display their position label.

## Assumptions

- The reported cause is that the dropdown only requests active players; the fix widens it to all statuses.
- The status shown is the player's status as already exposed by the players list; no new data is introduced. The position label is used in the position dropdown only, not in the player dropdown (decided by the user after the first version).
- "PlayerDropdown" is satisfied by extending or replacing the existing generic player select, rather than creating a duplicate component.
- Adding an inactive player to a game does not change their status; status handling stays under the automatic status calculation of spec 025.
- The admin game page and the "Invitado por" field of the player form (create and edit) use the shared dropdown; in the edit form the player being edited is not offered as their own inviter. Other pickers may adopt it later.
