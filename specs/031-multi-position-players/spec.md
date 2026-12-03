# Feature Specification: Multi-Position Players

**Feature Branch**: `develop` (no dedicated branch; spec directory `026-multi-position-players`)

**Created**: 2026-11-28

**Status**: Draft

**Input**: User description: "Multi-position players: a player can play in several positions. The position is recorded per game appearance (loaded from the CSV import apariciones 'Posicion' column, and settable per game when a player is added). When a player signs up for a game they get their default position, and the game admin can change it at any game status (before, during, after). A player's displayed position (roster and player/{id}) is their latest current position. The player/{id} page also lists the other positions they have played with a count of appearances per position. Enables a statistic: goals conceded / clean sheets while playing as goalkeeper, even for a player who is now a forward."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Admin sets a player's position per game (Priority: P1)

A game admin adds a player to a game (or a player signs up) and the player is placed in their default position. The admin can change that position for this game only, at any time: before kickoff, while the game is in progress, or after it has been played (for example to correct what really happened).

**Why this priority**: Everything else (latest position, history, goalkeeper stats) depends on a position being recorded per appearance.

**Independent Test**: Create a game, add a player whose default is forward, change their position in that game to goalkeeper, reload and confirm the game shows goalkeeper while the player's default is untouched.

**Acceptance Scenarios**:

1. **Given** a scheduled game and a player with a default position, **When** the player signs up or the admin adds them without choosing a position, **Then** the appearance starts with the player's default position.
1a. **Given** an admin adding a player to a game, **When** they choose a position in the add control, **Then** the appearance starts with that position instead of the default.
2. **Given** an appearance in a game, **When** the admin chooses another position, **Then** the new position is saved for that game only and other games are unchanged.
3. **Given** a game that is upcoming, in progress or already played, **When** the admin edits an appearance's position, **Then** the change is accepted in every status.
4. **Given** a player with no default position, **When** they are added to a game, **Then** the appearance has no position until the admin sets one, and the game still works.
5. **Given** a request without a valid token, or from a signed-in player without admin or editor rights, **When** it tries to change an appearance's position, **Then** it is refused.

---

### User Story 2 - Historical positions arrive through the CSV import (Priority: P1)

When the admin imports the appearances file (`apariciones.csv`), each row's "Posicion" value becomes the position of that player in that game.

**Why this priority**: The club's history already holds the positions people played; without importing them the history and goalkeeper statistics start empty.

**Independent Test**: Import a file with the same player as goalkeeper in one game and forward in another, then check both appearances have the right position.

**Acceptance Scenarios**:

1. **Given** an appearances row with a valid "Posicion", **When** the import runs, **Then** that appearance stores that position.
2. **Given** a row with an empty "Posicion" for an appearance that has no position yet, **When** the import runs, **Then** the appearance falls back to the player's default position (or none) and the row is not rejected.
3. **Given** a row with an empty "Posicion" for an appearance that already has a position, **When** the import runs, **Then** the existing position is kept.
4. **Given** a row with an unrecognised "Posicion", **When** the import runs, **Then** the import records a warning naming the row and value, and the position is resolved as in scenarios 2 and 3.
5. **Given** a player whose default position differs from the one in the file, **When** the import runs, **Then** the file's position prevails for those games and the default is only used for games with no position information.
6. **Given** an import that is re-run on the same file, **Then** positions are not duplicated and match the file.

---

### User Story 3 - Roster and profile show the player's latest position (Priority: P2)

The roster and the player page show one current position per player: the position of their most recent appearance. A player who started as a goalkeeper and now plays as a centre forward appears as a centre forward everywhere.

**Why this priority**: It is the visible effect of the change for every visitor, but needs the recorded data from stories 1 and 2.

**Independent Test**: A player whose latest appearance is as a forward and an earlier one as a goalkeeper appears as a forward in the roster, and the roster position filter treats them as a forward.

**Acceptance Scenarios**:

1. **Given** a player with several appearances, **When** viewing the roster or player page, **Then** the position shown is that of the most recent played appearance.
2. **Given** a player with no appearances, **When** viewing them, **Then** their default position is shown.
3. **Given** an upcoming game where the admin set a position, **When** the game has not been played yet, **Then** the shown position is still that of the latest played game.
4. **Given** the roster position filter, **When** filtering by a position, **Then** players are matched by their latest position.

---

### User Story 4 - Player page lists positions played, grouped, with counts (Priority: P2)

On the player page, besides the current position, visitors see the position groups the player has played in (goalkeeper, defender, midfielder, forward) with the number of appearances in each group (for example, "Goalkeeper 12", "Defender 3"). Selecting a group reveals its detail: each specific position in that group with its own count (for example, under Defender: "CB 2", "RB 1").

**Why this priority**: It tells the player's story across roles and is the visible proof of the multi-position data.

**Independent Test**: A player with 12 games as goalkeeper and 3 as defender shows both positions with counts 12 and 3.

**Acceptance Scenarios**:

1. **Given** a player with appearances in several groups, **When** viewing their page, **Then** each group played is listed with its appearance count, most played first.
2. **Given** a group in the list, **When** the visitor selects it, **Then** its detail opens showing each specific position played in that group with its count, and selecting it again closes it.
3. **Given** a group's detail, **Then** the specific counts add up to the group count.
4. **Given** a player who has only ever played one group, **Then** the group is still shown and can be expanded, but no "other positions" label is used.
5. **Given** appearances without a position, **Then** they are not counted in any group.
6. **Given** an appearance from a game that has not been played yet, **Then** it is not counted.
7. **Given** a keyboard or touch user, **Then** groups can be opened and closed without a mouse and the open state is announced.

---

### User Story 5 - Goalkeeper statistics for any player (Priority: P3)

A player who now plays outfield but kept goal in the past sees their goalkeeper record on their page: games played as goalkeeper, goals conceded in them, and clean sheets (games with zero goals conceded).

**Why this priority**: It is the motivating statistic but is only meaningful once positions are recorded per game.

**Independent Test**: A current forward with three games as goalkeeper (conceding 0, 2 and 1) shows 3 games, 3 goals conceded and 1 clean sheet.

**Acceptance Scenarios**:

1. **Given** a player with goalkeeper appearances in played games, **When** viewing their page, **Then** games as goalkeeper, goals conceded and clean sheets are shown, regardless of their current position.
2. **Given** a player with no goalkeeper appearances, **Then** no goalkeeper statistics block is shown.
3. **Given** a game with the final score recorded, **When** a player was goalkeeper in it, **Then** the goals conceded are the opponent's goals in that game.
4. **Given** a game without a final score, **Then** it is excluded from goals conceded and clean sheets.

### Edge Cases

- Two players listed as goalkeeper in the same game: both are credited with the game's conceded goals (the club does not record substitution minutes per position).
- The most recent played appearance has no position: the latest appearance that does have a position decides the current position.
- A player's default position is changed later: past appearances keep the position they were recorded with.
- Admin changes a position in a played game: the player's latest position, the counts and goalkeeper statistics update accordingly.
- The latest played game is ambiguous (two games on the same day): the one with the later kickoff wins, and ties fall back to the most recently created appearance.
- A player removed from a game or deleted: their appearances and counts disappear with them; guests keep their own history.
- Appearances that were only signed up for but never played (not confirmed or game cancelled) do not count toward history.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST store a position for each player's appearance in a game, independent of the player's default position.
- **FR-002**: A new appearance MUST start with the player's default position when one exists, whether the player signs up or an admin adds them, unless the admin chooses a position while adding the player, in which case the chosen position is used.
- **FR-003**: Admins and editors MUST be able to change the position of an appearance in a game in any game status (upcoming, in progress, played).
- **FR-004**: Changing an appearance's position MUST require a valid authentication token belonging to an admin or editor; requests with no token, an invalid or expired token, or a lower role (player) MUST be refused.
- **FR-005**: The appearances CSV import MUST read the "Posicion" column into each appearance's position, reusing the existing position vocabulary. A position present in the file MUST prevail over the player's default and over any value previously stored for that game. The player's default position MUST be used only as a fallback for games that have no position information, and an empty cell MUST NOT erase a stored position. This applies to both ways of loading the file: the import in the admin API and the `seed-import` script.
- **FR-006**: The import MUST report a warning, not a failure, for an unrecognised position value, and MUST stay idempotent on re-run.
- **FR-007**: A player's displayed current position MUST be the position of their most recent played appearance that has a position, falling back to the default position when they have none.
- **FR-008**: The roster, the player page, the roster position filter and the position shown in the statistics tables MUST all use that current position.
- **FR-009**: The player page MUST list the position groups (goalkeeper, defender, midfielder, forward) the player has played in with the number of played appearances in each, ordered from most to least played (ties follow the order goalkeeper, defender, midfielder, forward; specific positions inside a group follow the same rule, using the position order of the roster).
- **FR-009a**: Selecting a group MUST reveal each specific position played within it with its own count; the specific counts MUST sum to the group count. Groups never played MUST NOT be listed.
- **FR-010**: The player page MUST show goalkeeper statistics (games as goalkeeper, goals conceded, clean sheets) for any player with at least one goalkeeper appearance, regardless of their current position.
- **FR-011**: Goals conceded and clean sheets MUST only be computed from played games with a recorded final score.
- **FR-012**: Existing data MUST keep working: appearances created before this feature MUST show the player's default position until an admin or an import sets a different one.
- **FR-013**: Every new user-visible text MUST be available in Spanish through the existing translation files.
- **FR-014**: Positions MUST be shown with the same readable names and badges already used across the public site; inside an opened position group each position shows its badge and its readable name.

### Key Entities

- **Player**: a club member with a default position, used when no per-game position exists. Their displayed position is derived from their appearances.
- **Appearance (game participant)**: a player's participation in one game; now also holds the position played in that game.
- **Position group**: one of goalkeeper, defender, midfielder, forward; every specific position belongs to exactly one group.
- **Position history (derived)**: for a player, the count of played appearances per group and, within each group, per specific position, plus the latest position.
- **Goalkeeper record (derived)**: for a player, the games, goals conceded and clean sheets across their goalkeeper appearances.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An admin can change a player's position in a game in under 15 seconds from the game page, in any game status.
- **SC-002**: After importing the historical appearances file, 100% of rows with a valid "Posicion" show that position in their game, and every invalid value is listed in the import warnings.
- **SC-003**: For 100% of players with at least one played appearance, the roster and the player page show the same current position.
- **SC-004**: The player page group counts, per-position detail and goalkeeper figures match a manual count of the player's played appearances in a sample of at least 5 players.
- **SC-005**: Existing roster, game and statistics pages show no regression for players who have only ever played one position.

## Assumptions

- Terms: an *appearance* is a player's entry in one game (the participant record); the *default position* is the one on the player's profile; the *current position* is the latest position, as defined in FR-007.
- Public pages may take up to 5 minutes to reflect a position change because player and statistics responses are cached for that long; admin screens refresh immediately. In local development the browser revalidates instead of caching, so a change shows on the next navigation.

- The existing detailed position vocabulary (goalkeeper, centre-back, full-backs, midfield roles, forward roles) stays as it is. The four families named in the request (goalkeeper, defender, midfielder, forward) are groupings of it. The player page shows counts per group first and per specific position on demand.
- Grouping of specific positions: GK is goalkeeper; CB, RB, LB are defenders; RWB, LWB, DMF, CMF, AMF, RMF, LMF are midfielders (wing-backs count as midfielders); SS, CF, RWF, LWF are forwards.
- "Latest" means the most recent played game by date, not the last position edited.
- The player's default position remains editable as today and acts only as the starting value for new appearances.
- Goals conceded per game come from the recorded final score of that game; no per-minute goalkeeper substitution tracking is in scope.
- Only appearances in played games count for history, counts and goalkeeper statistics.
- Team-wide leaderboards for clean sheets are out of scope; this feature only exposes the per-player goalkeeper record.
- Existing admin and editor roles are the only ones allowed to edit positions.
