# Feature Specification: Fix Game Creation Form

**Feature Branch**: `release/1.1.0` (no dedicated branch; spec directory `029-fix-game-create-form`)

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Create new spec 034. Push existing 029 into 036. This new spec should address a bug during the admin/games/create creation process. We're missing an input for Away team goals. New Player dropdown is not adding the selected player onSelect to the list of game participants. Remove the PositionSelect above the PlayerSelect dropdown since each player position can be changed from the game participant table. Update how the game participants are saved in a game: instead of saving each game participant after a user selects them using the player select, save them together with the existing 'Guardá el partido' submit button. Such submit button should be used to save the game info as well as the game participants in one single click (potentially firing two request, one for game/{id} and the other for game/{id}/participants if such endpoint exist). Move this submit button from the actual ui position into the far right of the same line where 'Programar Partido' title lives."

## Clarifications

### Session 2026-12-02

- Q: Should staged participants (pick/remove, then one save) also apply when editing an existing game, or only when creating? → A: Both screens: on create and edit, picked or removed players are held until "Guardá el partido" saves everything.
- Q: On the edit screen of a played game, should per-player stats (goals, assists, cards) also wait for the save? → A: Yes. Stats are saved together with the game and the lineup when the admin presses "Guardá el partido"; nothing saves earlier.
- Q: How should Ministros FC's own goals be set when the admin enters the rival's goals? → A: Manual: a "Ministros goals" input next to the rival's, both optional and editable. The goals typed per player must never add up to more than the Ministros goals value, because the admin may know the result without knowing who scored (player goals can be fewer than the Ministros goals, never more).
- Q: Who may use the goals inputs? → A: Anyone who can create or edit a game (admins and editors, and any role allowed to edit games today). Changing a game's status stays admin-only.
- Q: If some players have goals but the Ministros goals input is empty, block saving or save with it empty? → A: Block. If any participant has goals, the Ministros goals value is required and must be at least the sum of the players' goals.
- Q: If the maximum players is lowered below the number of players already picked, block saving or save anyway? → A: Block saving with a clear message until the number of picked players is at most the cap (raise the cap or remove players).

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
6. **Given** more players are picked than the maximum players value (for example the cap was lowered afterwards), **When** the admin tries to save, **Then** saving is blocked with a clear message until the admin raises the cap or removes players.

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
5. **Given** the game details are valid but the participants cannot be saved (for example a picked player no longer exists), **When** the admin presses the button, **Then** nothing is saved, the game is not created, the error says what failed, and everything the admin entered is still on screen.
6. **Given** the new-game screen on a wide or narrow window, **When** the admin looks at the title line, **Then** the title "Programar Partido" is at the left and the "Guardá el partido" button is at the far right of the same line.

---

### User Story 3 - Record the full score when creating a game (Priority: P2)

The game form has two inputs next to the other game details, available to anyone who can create or edit a game: the goals scored by Ministros FC and the goals scored by the rival ("Away team goals"). Both are optional: the admin leaves them empty for a game that has not been played, or enters numbers for a game already played (for example when loading a past result). The goals entered per player in the participants table can never add up to more than the Ministros goals, but they can add up to less, because the admin may know the result without knowing who scored. The values are saved with the game and shown wherever the game's score is shown.

**Why this priority**: Without these inputs the result cannot be recorded during creation, so past games are created with an incomplete result. It is independent of the participants work, except for the consistency check between player goals and the team total.

**Independent Test**: Create a game with Ministros goals 3 and rival goals 1, give two players 1 goal each, and confirm it saves and shows 3–1; then try to give the players 4 goals in total and confirm saving is blocked.

**Acceptance Scenarios**:

1. **Given** the new-game form, **When** the admin looks at it, **Then** there are two clearly labeled inputs, one for Ministros goals and one for the rival's goals, next to the other game details.
2. **Given** both inputs are left empty, **When** the game is saved, **Then** the game is created without a score.
3. **Given** the admin enters whole numbers from 0 up in both inputs, **When** the game is saved, **Then** the game shows that score.
4. **Given** the admin enters a negative number, a decimal, or text, **When** they try to save, **Then** the input is rejected with a clear message and nothing is saved.
5. **Given** Ministros goals is 3 and the participants' goals add up to 2, **When** the admin saves, **Then** the game is saved (the scorers of one goal are simply unknown).
6. **Given** Ministros goals is 2 and the participants' goals add up to 3, **When** the admin tries to save, **Then** saving is blocked with a message saying the player goals exceed the team goals, and nothing is saved.
7. **Given** some participant has goals and the Ministros goals input is empty, **When** the admin tries to save, **Then** saving is blocked with a message asking for the team total.
8. **Given** the participants' goals add up to more than the Ministros goals value, **When** the admin raises the Ministros goals or lowers a player's goals, **Then** the message disappears as soon as the player goals no longer exceed the team total.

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
- The maximum number of players is lowered below the number of rows already picked: the cap message is shown and saving is blocked until the admin raises the cap or removes rows (FR-021).
- The admin presses the button with an incomplete form (required rival, date, place, type or tournament missing): the existing validation messages appear and nothing is saved.
- Creating a team mid-form (the existing "create team" detour) and returning: the picked participants and the rival goals value are still there, as the rest of the draft is today.
- Participants' goals add up to more than the Ministros goals: saving is blocked and the message points at the mismatch; either value can be corrected.
- The Ministros goals input is cleared (or left empty) after player goals were entered: saving is blocked with a message asking for the team total (FR-020).
- The admin refreshes the page: unsaved picks are lost, the same as any unsaved form.
- Two admins edit the same game: the last save wins, as today (the games service does not check for concurrent edits).
- On the edit screen the admin removes a saved participant and then leaves without saving: the participant is still on the game, because removals are held until save.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Picking a player in "Anotar jugador" (on the new-game and the edit-game screens) MUST add that player to the participants table immediately, without storing anything.
- **FR-002**: The participants count MUST reflect the rows currently in the table, including rows not yet saved.
- **FR-003**: A player already in the table MUST NOT be offered again in the dropdown, and MUST be offered again once removed from the table.
- **FR-004**: The maximum-players limit MUST keep working: when the table is full the control is disabled and the existing message is shown.
- **FR-005**: An admin MUST be able to remove an added participant before saving.
- **FR-006**: The "Anotar jugador" block MUST NOT contain a position selector; position is set per participant in the participants table.
- **FR-007**: A participant's position chosen in the table before saving MUST be saved with the game; a participant without a chosen position MUST fall back to the player's default position.
- **FR-008**: On both the new-game and the edit-game screens, adding or removing participants, changing their position, or changing their match stats (goals, assists, yellow and red cards), MUST NOT create or change anything in the system until the admin presses "Guardá el partido".
- **FR-009**: "Guardá el partido" MUST save the game details and the full participants list as a single admin action (one click), whether the system does it in one step or in two.
- **FR-010**: While saving, the button MUST show a saving state and MUST NOT allow a second save.
- **FR-011**: If saving the game fails, the form MUST keep everything the admin entered and picked, show the error, and leave no half-created game behind.
- **FR-012**: Saving the game and its participants MUST be all-or-nothing: if the participants cannot be saved, the game MUST NOT be saved either, and the admin MUST be told clearly what failed.
- **FR-013**: After a successful save the admin MUST be taken to the return destination used today (games list by default).
- **FR-014**: The "Guardá el partido" button MUST be placed at the far right of the same line as the "Programar Partido" title and MUST no longer appear inside the form card.
- **FR-015**: The game form MUST include, for anyone who can create or edit a game, two inputs, one for the goals scored by Ministros FC and one for the goals scored by the rival ("Away team goals"), both optional, accepting whole numbers from 0 up.
- **FR-016**: Both goals values MUST be saved with the game and shown wherever the game's score is shown today; an empty value MUST save as "no score" for that side.
- **FR-017**: Invalid goals values (negative, decimal, non-numeric) in either input MUST be rejected with a clear message before anything is saved.
- **FR-018**: Existing behavior MUST be preserved for the "create team" detour (draft kept, including picked participants), the return destination, the admin-only status field on the edit screen, and the signed-in role restrictions for who may create and edit games.
- **FR-019**: The sum of goals entered per participant MUST NOT be greater than the Ministros goals value; when it is, the form MUST show a clear message and block saving before anything is stored. A sum lower than the Ministros goals value MUST be accepted.
- **FR-020**: When any participant has one or more goals, the Ministros goals value MUST be provided; if it is empty, the form MUST show a clear message and block saving before anything is stored. When no participant has goals, an empty Ministros goals value is allowed.
- **FR-021**: The form MUST NOT save while the number of picked participants is greater than the maximum players value; it MUST show a clear message and block saving before anything is stored.

### Key Entities *(include if feature involves data)*

- **Game**: a scheduled or played match of Ministros FC against a rival; has date, place, type, tournament, maximum players, and a score made of Ministros' goals and the rival's goals (both may be empty until played).
- **Game participant**: a player attached to one game, with the position they play in that game (defaults to the player's own position) and, once the game is played, per-game stats (goals, assists, yellow and red cards).
- **Pending participant list**: the unsaved set of players the admin has picked for the game on screen; it only becomes real participants when the game is saved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin can schedule a game with a full lineup (up to 14 players) in a single screen visit and a single save click, with no extra steps after picking players.
- **SC-002**: 100% of players picked in the dropdown appear in the participants table within one second of choosing them.
- **SC-003**: After one press of "Guardá el partido", the saved game contains exactly the players shown in the table, with the positions shown, in every tested case (0, 1, and a full lineup).
- **SC-004**: Leaving the screen without saving leaves zero new games and zero new participants in the system.
- **SC-005**: The save button is visible on the title line without scrolling on desktop and phone widths.
- **SC-006**: A game created with Ministros and rival goals values shows both values in the games list and game detail in 100% of tested cases; a side left empty shows no score for that side.
- **SC-007**: In 100% of tested cases where the participants' goals add up to more than the Ministros goals, saving is blocked before anything is stored; in 100% of cases where they add up to the same or fewer, saving is allowed.

## Assumptions

- The same game form is used to create and to edit games, so the changes (staged participants saved with one button, no position selector above the dropdown, button on the title line, rival goals input) apply to both screens. On the edit screen, adding or removing a participant is also held until "Guardá el partido" saves everything; nothing changes on the game until then.
- "Away team goals" means the goals scored by the rival and "Ministros goals" the goals scored by Ministros FC, matching how the game's score is already stored.
- Both goals inputs are optional so that a game not yet played can still be scheduled.
- The game and its participants may be stored through one request or two, as long as the admin experience is one click and the save is all-or-nothing (FR-012).
- Only admins and editors reach this screen; who may create and edit games is unchanged, and every one of those roles can use the goals inputs. Changing a game's status stays admin-only.
- Terminology: "lineup" means the staged participants of the game on screen; "Away team goals" means the rival's goals.
- The maximum players cap still applies to the number of rows in the table.
- Spec 034 replaces the former spec 034 (`fix-shared-esm-and-register`), which was renumbered to 036 as part of this change; its content was not modified.
