# Feature Specification: Fix Game Creation Form

**Feature Branch**: `release/1.1.0` (no dedicated branch; spec directory `029-fix-game-create-form`)

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Create new spec 029. Push existing 029 into 036. This new spec should address a bug during the admin/games/create creation process. We're missing an input for Away team goals. New Player dropdown is not adding the selected player onSelect to the list of game participants. Remove the PositionSelect above the PlayerSelect dropdown since each player position can be changed from the game participant table. Update how the game participants are saved in a game: instead of saving each game participant after a user selects them using the player select, save them together with the existing 'Guardá el partido' submit button. Such submit button should be used to save the game info as well as the game participants in one single click (potentially firing two request, one for game/{id} and the other for game/{id}/participants if such endpoint exist). Move this submit button from the actual ui position into the far right of the same line where 'Programar Partido' title lives."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Picking a player adds them to the participants list (Priority: P1)

An admin or editor opens the "Programar Partido" screen to schedule a new game. In the "Anotar jugador" control they pick a player. The player appears straight away as a row in the participants table next to the form, and the "Participantes (N)" count goes up. The player is not saved anywhere yet: nothing is stored until the admin saves the game. The admin can remove a row again before saving, change its position in the table, and add more players the same way.

**Why this priority**: This is the reported bug. On the creation screen, choosing a player does nothing today, so no lineup can be prepared while scheduling a game.

**Independent Test**: Open the new-game screen, pick two players from the dropdown, and confirm both rows appear in the participants table, the count reads 2, the dropdown no longer offers them, and no game exists yet in the games list.

**Acceptance Scenarios**:

1. **Given** the new-game screen with no participants, **When** the admin picks a player, **Then** that player appears as a row in the participants table and the count becomes 1.
2. **Given** a player already in the table, **When** the admin opens the dropdown, **Then** that player is not offered again.
3. **Given** the maximum number of players is set and already reached, **When** the admin views the control, **Then** it is disabled with the existing "cupo máximo" message and no more players can be added.
4. **Given** a player was added by mistake, **When** the admin removes the row, **Then** the player leaves the table, the count goes down, and the player is offered again in the dropdown.
5. **Given** players were picked and the admin leaves the screen without saving, **When** they check the games list, **Then** no game and no participants were created.

---

### User Story 2 - One save button for the game and its participants (Priority: P1)

The "Guardá el partido" button saves the game information and the whole list of participants in one click. It sits at the far right of the same line as the "Programar Partido" title, so it is visible without scrolling and is no longer inside the form card. After a successful save the admin is taken back to where they came from, as today. If saving fails, the admin sees what went wrong and keeps everything they typed and picked.

**Why this priority**: Saving each player the moment it is picked cannot work for a game that does not exist yet, and makes the screen behave differently from a normal form. A single save action is what the admin expects, and it is required for Story 1 to deliver value.

**Independent Test**: Fill the game details, pick three players, press the button once, and confirm the game exists afterwards with exactly those three participants.

**Acceptance Scenarios**:

1. **Given** valid game details and three picked players, **When** the admin presses "Guardá el partido" once, **Then** the game is created with those three participants and the admin is taken back to the games list (or the screen they came from).
2. **Given** valid game details and no participants, **When** the admin presses the button, **Then** the game is created with no participants.
3. **Given** the save is in progress, **When** the admin looks at the button, **Then** it shows a saving state and cannot be pressed again, so the game cannot be saved twice.
4. **Given** the game could not be saved (for example a required field is missing or the service fails), **When** the error appears, **Then** the picked participants and typed values are still on screen and no game is left half-created.
5. **Given** the game is saved but one or more participants cannot be saved, **When** the admin is told, **Then** the message says which part failed, the admin can retry from the game's edit screen, and the game is not silently lost.
6. **Given** the new-game screen on a wide or narrow window, **When** the admin looks at the title line, **Then** the title "Programar Partido" is at the left and the "Guardá el partido" button is at the far right of the same line.

---

### User Story 3 - Record the rival's goals when creating a game (Priority: P2)

The game form has an input for the goals scored by the rival ("Away team goals"). The admin can leave it empty for a game that has not been played, or enter a number for a game already played (for example when loading a past result). The value is saved with the game and shown wherever the game's score is shown.

**Why this priority**: Without it the rival's score cannot be recorded during creation, so past games are created with an incomplete result. It is independent of the participants work.

**Independent Test**: Create a game entering a rival goals value of 3 and confirm the saved game shows 3 as the rival's goals; create another leaving it empty and confirm it saves with no rival score.

**Acceptance Scenarios**:

1. **Given** the new-game form, **When** the admin looks at it, **Then** there is a clearly labeled input for the rival's goals next to the other game details.
2. **Given** the input is left empty, **When** the game is saved, **Then** the game is created without a rival score.
3. **Given** the admin enters a whole number from 0 up, **When** the game is saved, **Then** the game shows that rival score.
4. **Given** the admin enters a negative number, a decimal, or text, **When** they try to save, **Then** the input is rejected with a clear message and nothing is saved.

---

### User Story 4 - Position is chosen only in the participants table (Priority: P3)

The position selector above the player dropdown in "Anotar jugador" is gone. The player dropdown is the only control in that block. Each participant's position is chosen or changed in the participants table, as it already can be.

**Why this priority**: It removes a duplicate control that confuses the flow; the same task stays possible from the table.

**Independent Test**: Open the screen and confirm the "Anotar jugador" block has only the player dropdown, add a player, and change their position from the table.

**Acceptance Scenarios**:

1. **Given** the "Anotar jugador" block, **When** the admin looks at it, **Then** no position selector is shown above the player dropdown.
2. **Given** a participant in the table, **When** the admin changes their position there, **Then** the new position is kept and saved with the game.
3. **Given** a participant whose position was never changed, **When** the game is saved, **Then** the participant uses the player's own default position, as today.

---

### Edge Cases

- The admin picks the same player twice quickly: only one row exists.
- The maximum number of players is lowered below the number of rows already picked: the admin sees the cap message and must remove rows (or raise the cap) before saving, or saving is blocked with a clear message.
- The admin presses the button with an incomplete form (required rival, date, place, type or tournament missing): the existing validation messages appear and nothing is saved.
- Creating a team mid-form (the existing "create team" detour) and returning: the picked participants and the rival goals value are still there, as the rest of the draft is today.
- The admin refreshes the page: unsaved picks are lost, the same as any unsaved form.
- Two admins edit the same game: the existing conflict protection on saving keeps working.
- A game created with participants from the edit screen: see Assumptions about the edit screen.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Picking a player in "Anotar jugador" on the new-game screen MUST add that player to the participants table immediately, without storing anything.
- **FR-002**: The participants count MUST reflect the rows currently in the table, including rows not yet saved.
- **FR-003**: A player already in the table MUST NOT be offered again in the dropdown, and MUST be offered again once removed from the table.
- **FR-004**: The maximum-players limit MUST keep working: when the table is full the control is disabled and the existing message is shown.
- **FR-005**: An admin MUST be able to remove an added participant before saving.
- **FR-006**: The "Anotar jugador" block MUST NOT contain a position selector; position is set per participant in the participants table.
- **FR-007**: A participant's position chosen in the table before saving MUST be saved with the game; a participant without a chosen position MUST fall back to the player's default position.
- **FR-008**: Adding or removing participants, or changing their position, MUST NOT create or change anything in the system until the admin presses "Guardá el partido".
- **FR-009**: "Guardá el partido" MUST save the game details and the full participants list as a single admin action (one click), whether the system does it in one step or in two.
- **FR-010**: While saving, the button MUST show a saving state and MUST NOT allow a second save.
- **FR-011**: If saving the game fails, the form MUST keep everything the admin entered and picked, show the error, and leave no half-created game behind.
- **FR-012**: If the game is saved but its participants cannot be, the admin MUST be told clearly that the game exists and the participants were not saved, and MUST be able to finish from the game's edit screen.
- **FR-013**: After a successful save the admin MUST be taken to the return destination used today (games list by default).
- **FR-014**: The "Guardá el partido" button MUST be placed at the far right of the same line as the "Programar Partido" title and MUST no longer appear inside the form card.
- **FR-015**: The game form MUST include an input for the rival's goals ("Away team goals"), optional, accepting whole numbers from 0 up.
- **FR-016**: The rival's goals value MUST be saved with the game and shown wherever the game's score is shown today; an empty value MUST save as "no score".
- **FR-017**: Invalid rival goals values (negative, decimal, non-numeric) MUST be rejected with a clear message before anything is saved.
- **FR-018**: Existing behavior MUST be preserved for the "create team" detour (draft kept, including picked participants), the return destination, the status/score fields available on the edit screen for admins, and the signed-in role restrictions.

### Key Entities *(include if feature involves data)*

- **Game**: a scheduled or played match of Ministros FC against a rival; has date, place, type, tournament, maximum players, and a score made of Ministros' goals and the rival's goals (both may be empty until played).
- **Game participant**: a player attached to one game, with the position they play in that game (defaults to the player's own position) and, later, per-game stats.
- **Pending participant list**: the unsaved set of players the admin has picked for the game on screen; it only becomes real participants when the game is saved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin can schedule a game with a full lineup (up to 14 players) in a single screen visit and a single save click, with no extra steps after picking players.
- **SC-002**: 100% of players picked in the dropdown appear in the participants table within one second of choosing them.
- **SC-003**: After one press of "Guardá el partido", the saved game contains exactly the players shown in the table, with the positions shown, in every tested case (0, 1, and a full lineup).
- **SC-004**: Leaving the screen without saving leaves zero new games and zero new participants in the system.
- **SC-005**: The save button is visible on the title line without scrolling on desktop and phone widths.
- **SC-006**: A game created with a rival goals value shows that value in the games list and game detail in 100% of tested cases; a game created with the input empty shows no rival score.

## Assumptions

- The same game form is used to create and to edit games. The changes (staged participants saved with one button, no position selector above the dropdown, button on the title line, rival goals input) apply to the shared form, so they also apply to the edit screen. Existing per-row actions on already-saved participants in the edit screen (stats, positions on saved games) keep working as they do today.
- "Away team goals" means the goals scored by the rival; Ministros' own goals keep following the existing rule and are not changed by this spec.
- The rival goals input is optional so that a game not yet played can still be scheduled.
- The game and its participants may be stored through one request or two, as long as the admin experience is one click; if the game saves and the participants do not, the game is kept and the admin is told (FR-012).
- Only admins and editors reach this screen; permissions are unchanged.
- The maximum players cap still applies to the number of rows in the table.
- Spec 029 replaces the former spec 029 (`fix-shared-esm-and-register`), which was renumbered to 036 as part of this change; its content was not modified.
