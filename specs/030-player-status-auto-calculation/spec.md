# Feature Specification: Automatic Player Status Calculation

**Feature Branch**: `feat/025-player-status-auto-calculation`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "Recalculate how a player status (active/inactive) is defined. Today it is loaded manually through CSV import or by hand in the admin. The status should be calculated: a player is active if they played two or more of the team's last four games, otherwise inactive. The calculation runs right after a game turns completed. In the admin only, the Player Status dropdown gets a third option, 'Auto', next to 'Activo' and 'Inactivo'. With 'Auto' the calculation applies; with 'Activo' or 'Inactivo' the manual choice prevails. CSV import sets every player to 'Auto' and runs the calculation once after import. The status stays Activo/Inactivo for display, and a separate attribute (statusMode) decides whether it is calculated. A new admin section `/admin/settings` lets admins configure the minimum number of games required for a player to be considered active, and is the home for future settings. All text is displayed in Spanish."

## Clarifications

### Session 2026-12-01

- Q: How should the manual/automatic distinction be modeled? → A: Keep the displayed status (Activo/Inactivo) and add a separate *statusMode* with two values, automatic and manual. The admin dropdown merges both into Activo / Inactivo / Auto.
- Q: What does "played" mean? → A: A confirmed participant of a completed game.
- Q: What is the activity threshold? → A: Two or more appearances in the team's last four completed games (not "more than two").
- Q: Are guest players subject to the rule? → A: No, they are excluded.
- Q: What happens to existing players at release? → A: They are migrated to automatic mode and calculated once.
- Q: What if fewer than four completed games exist? → A: The rule is applied to the games that exist; a player needs at least the minimum number of appearances (two by default).
- Q: Should the threshold be configurable? → A: Yes. The minimum number of games is a setting editable in a new admin section `/admin/settings`, which is also the home for future settings. The four-game window itself stays fixed.

### Session 2026-12-01 (analysis follow-up)

- Q: How often must the recalculation run? → A: Mostly once a week, because the club plays one game per week; it runs right after a game completes (immediately for admin completions, within 5 minutes for scheduled ones) and on admin actions. No additional scheduler.
- Q: What is the property called? → A: `statusMode` everywhere (spec, plan, tasks, contracts).
- Q: Do games leaving completed or being deleted trigger a recalculation? → A: No (accepted gap, FR-006); the next trigger corrects statuses.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Status follows recent participation automatically (Priority: P1)

An admin or editor completes a game. Right after the game turns "completed", every player set to automatic status is re-evaluated against the team's last four completed games. Players who played in at least the minimum number of those games (two by default) become Activo; everyone else becomes Inactivo. Nobody has to edit players by hand to keep the roster current.

**Why this priority**: This is the core of the feature. It replaces a manual, error-prone chore with a rule the whole team can trust, and every public roster/stats view benefits immediately.

**Independent Test**: With a set of players on automatic mode and four completed games, complete a fifth game and verify each player's displayed status matches the "played at least the minimum number of the last 4 team games" rule.

**Acceptance Scenarios**:

1. **Given** a player on automatic mode who played in 2 of the team's last 4 completed games and a minimum of 2, **When** the most recent game is completed, **Then** the player's status is Activo.
2. **Given** a player on automatic mode and currently Activo who now has only 1 appearance in the last 4 completed games, **When** a new game is completed and pushes them to that count, **Then** the player's status becomes Inactivo.
3. **Given** a player on automatic mode who is Inactivo and plays in the game that just completed, bringing their total to 2 of the last 4, **When** the game is completed, **Then** the player's status becomes Activo.
4. **Given** a game transitions to completed (whether by an admin action or by the scheduled automatic transition), **When** the transition finishes, **Then** the recalculation has been applied without any further user action.
5. **Given** a game that does not become completed (for example scheduled, in progress or cancelled), **When** its state changes, **Then** no player status is recalculated.

---

### User Story 2 - Admin can pin a status manually (Priority: P1)

In the admin panel, the player status dropdown offers three options: "Activo", "Inactivo" and "Auto". Choosing "Activo" or "Inactivo" pins that status: the automatic calculation never overrides it. Choosing "Auto" hands control back to the calculation, and the player's status is brought up to date immediately.

**Why this priority**: Without an override, edge cases (injured players, loaned players, retired players still on the roster) would be wrongly flagged. It is required for the automatic rule to be acceptable.

**Independent Test**: Set a player to "Inactivo" while they meet the active rule, complete a game, and confirm they remain Inactivo; then switch them to "Auto" and confirm they become Activo.

**Acceptance Scenarios**:

1. **Given** a player pinned to "Inactivo" who meets the active rule, **When** a game is completed, **Then** the player remains Inactivo.
2. **Given** a player pinned to "Activo" who does not meet the active rule, **When** a game is completed, **Then** the player remains Activo.
3. **Given** a player pinned to "Inactivo" who meets the active rule, **When** an admin selects "Auto", **Then** the player's status becomes Activo right away, without waiting for another game.
4. **Given** an admin editing a player, **When** the dropdown is opened, **Then** it shows exactly "Activo", "Inactivo" and "Auto", with the current mode preselected.
5. **Given** a player on automatic mode, **When** an admin views them, **Then** the dropdown shows "Auto" selected and the resulting status (Activo or Inactivo) is still visible next to it.

---

### User Story 3 - Admin configures the minimum games in a settings section (Priority: P2)

An admin opens a new "Configuración" section at `/admin/settings`. It shows one setting: "Cantidad mínima de partidos para que un jugador se considere activo", prefilled with the current value (2 by default). The admin changes the number and saves; every automatic-mode player is re-evaluated immediately with the new value. The section is built so further settings can be added later without redesigning it.

**Why this priority**: The rule works with the default value without this screen, but the club needs to tune it without a code change, and the page becomes the foundation for future settings.

**Independent Test**: Open `/admin/settings`, change the minimum from 2 to 3, save, and verify that automatic players with exactly 2 appearances in the last four games become Inactivo while pinned players do not change.

**Acceptance Scenarios**:

1. **Given** an admin, **When** they open `/admin/settings`, **Then** they see the Spanish label "Cantidad mínima de partidos para que un jugador se considere activo" with the current value.
2. **Given** a valid new value, **When** the admin saves, **Then** the value is persisted, a success message in Spanish is shown, and automatic players are recalculated immediately.
3. **Given** an invalid value (empty, not a whole number, below 1 or above 4), **When** the admin tries to save, **Then** the save is blocked and a Spanish validation message explains the allowed range.
4. **Given** a user without permission to manage settings, **When** they try to open `/admin/settings` or save a value, **Then** access is denied and nothing changes.
5. **Given** the settings section, **When** a visitor or a non-admin area is browsed, **Then** the section is not reachable or visible outside the admin panel.
6. **Given** the admin navigation, **When** an authorized admin looks at it, **Then** a link to "Configuración" is available.

---

### User Story 4 - CSV import starts everyone on Auto (Priority: P2)

When an admin imports the CSV data (players, courts, history, appearances), every imported player is placed on automatic mode, and once the import finishes the calculation runs a single time so the roster shows the right statuses straight away.

**Why this priority**: It makes the historical data consistent with the new rule from day one. It is lower than P1 because the feature already works for new games without it.

**Independent Test**: Import a CSV containing players with a status column and several completed games, then verify all players are on automatic mode and their statuses match the rule applied to the imported history.

**Acceptance Scenarios**:

1. **Given** a CSV import that includes a status value per player, **When** the import completes, **Then** every imported player is on automatic mode regardless of the CSV value.
2. **Given** an import that finishes successfully, **When** the import ends, **Then** the status calculation runs exactly once for all players on automatic mode, using the imported games and the current minimum-games setting.
3. **Given** a failed or partially failed import, **When** the import ends, **Then** no statuses are changed by the calculation for data that was not imported.

---

### User Story 5 - Public views only display the result (Priority: P3)

Everywhere outside the admin panel (rosters, stats, public player pages) the status is shown as Activo or Inactivo exactly as before. Visitors never see the "Auto" mode; it exists only in the admin panel.

**Why this priority**: It protects the existing public experience; it is mostly a non-regression guarantee.

**Independent Test**: Browse the public roster and stats pages for players in each mode and confirm only Activo/Inactivo appear and filters by status still work.

**Acceptance Scenarios**:

1. **Given** players on automatic and manual mode, **When** a visitor views public pages, **Then** only Activo or Inactivo is displayed, with no mention of the mode.
2. **Given** an admin player list filtered by status, **When** filtering by Activo or Inactivo, **Then** results are based on the resulting status, not on the mode.

---

### Edge Cases

- **Fewer than four completed games exist** (new season or early data): the rule is evaluated over the games that exist; a player needs at least the minimum number of appearances (two by default) to be Activo. With only one completed game, everyone on automatic mode is Inactivo.
- **Games completed out of order** (an older game is completed after a newer one): "last four" is determined by game date, not by the order in which they were completed.
- **Cancelled, scheduled and in-progress games** are never part of the "last four".
- **A completed game is later edited** (participants or attendance corrected after completion): statuses of automatic players are recalculated so they stay consistent with the corrected data.
- **Several games complete close together** (the scheduled job completes multiple games in one run): the final statuses must equal the result of evaluating the rule once against the final state, regardless of order.
- **Guest players**: they are excluded from the calculation and their status is unchanged.
- **Player with no participation history**: on automatic mode, becomes Inactivo.
- **A player pinned manually then switched to Auto while no game has been completed recently**: the status is recalculated immediately from the existing history.
- **A player deleted or merged** while games are being completed: the calculation ignores them without failing the game completion.
- **Calculation failure**: if the recalculation fails, the game still becomes completed; the failure is logged and the next completion, a settings change or an admin switching a player to Auto corrects statuses.
- **Setting never saved**: if no value has been stored, the default of 2 applies.
- **Setting changed while a game is being completed**: the recalculation uses the value that is stored when it runs, and the result is consistent with the final stored value.
- **Minimum equals 4**: only players who played all of the last four completed games are Activo; the settings screen allows it.
- **Concurrent edits of the setting by two admins**: the last save wins and recalculation reflects that final value.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Each player MUST have two distinct pieces of information: a *displayed status* (Activo or Inactivo, used everywhere in the UI) and a *statusMode* (automatic or manual) that says whether that status is calculated or fixed by an admin.
- **FR-002**: For players on automatic mode, the system MUST set the status to Activo when the player participated in at least the configured minimum number of games (default 2) among the team's last four completed games, and to Inactivo otherwise.
- **FR-003**: "Participated" MUST mean the player is a confirmed participant of a completed game.
- **FR-004**: "The team's last four games" MUST be the four most recent games, by game date, whose status is completed. Cancelled, scheduled and in-progress games MUST NOT count. The window size of four is fixed.
- **FR-005**: The system MUST recalculate statuses of all automatic-mode players right after any game transitions to completed, regardless of how the transition happened. When a user completes a game, the recalculation is immediate. When the game completes on schedule, it happens when the scheduled transition runs, which can be up to 5 minutes after the game ends. The club plays about one game per week, so one recalculation per week is the expected cadence and no more frequent run is required.
- **FR-006**: The system MUST NOT recalculate statuses when a game moves to any state other than completed.
- **FR-007**: Players on manual mode (Activo or Inactivo chosen by an admin) MUST keep their chosen status; the calculation MUST NOT change them.
- **FR-008**: In the admin panel, the player status control MUST offer exactly three options: "Activo", "Inactivo" and "Auto", with the player's current mode preselected.
- **FR-009**: Selecting "Activo" or "Inactivo" MUST set the status to that value and the mode to manual. Selecting "Auto" MUST set the mode to automatic and immediately set the status according to the rule.
- **FR-010**: The "Auto" option and the statusMode MUST NOT appear anywhere outside the admin panel; public views MUST keep showing only Activo or Inactivo.
- **FR-011**: The CSV import MUST set every imported player to automatic mode, ignoring any status value present in the CSV, and MUST run the calculation exactly once after the import finishes successfully.
- **FR-012**: Existing players at the time of release MUST be migrated to automatic mode and calculated once.
- **FR-013**: Newly created registered players (by an admin, registration or promotion) MUST default to automatic mode. Guest players MUST be excluded from the rule and keep their current behavior.
- **FR-014**: A change of a player's status caused by the calculation MUST be traceable (what changed, for which player, when and why) through the application logs.
- **FR-015**: Filters and lists that use player status (admin and public) MUST continue to work, using the resulting status.
- **FR-016**: Recalculation MUST be repeatable: running it twice on unchanged data MUST produce no further changes.
- **FR-017**: A failure of the calculation MUST NOT prevent a game from becoming completed.
- **FR-018**: The system MUST provide an admin section at `/admin/settings`, reachable from the admin navigation as "Configuración", where authorized admins can view and edit application settings.
- **FR-019**: The settings section MUST include a setting labelled "Cantidad mínima de partidos para que un jugador se considere activo", holding a whole number from 1 to 4, with a default of 2.
- **FR-020**: Saving a valid minimum-games value MUST persist it and MUST immediately recalculate all automatic-mode players using the new value. Invalid values MUST be rejected with a Spanish validation message and MUST NOT be persisted.
- **FR-021**: Only Admin users MUST be able to view or change settings; Editors and every other role MUST be denied. [Assumption: settings are Admin-only because they change roster behavior for everyone.]
- **FR-022**: The settings section MUST be designed as a list of independent settings so new settings can be added later without redesigning the page, and each setting MUST have its own default.
- **FR-023**: Every user-visible text introduced by this feature (settings page title, navigation entry, setting label and help text, validation and success messages, dropdown options) MUST be displayed in Spanish.

### Key Entities

- **Player**: Existing entity. Keeps its displayed status (Activo/Inactivo) and gains a *statusMode* attribute (automatic or manual). The displayed status is the only value shown to visitors.
- **statusMode**: Whether a player's status is calculated by the system (automatic) or fixed by an admin (manual). In the admin dropdown it appears merged with the status as Activo / Inactivo / Auto.
- **Application setting**: A named, admin-editable value with a default (first one: minimum number of games required to be considered active). Settings are global to the club.
- **Game**: Existing entity. Its transition to completed is the trigger for recalculation, and its date and status define the "last four games".
- **Game participation**: Existing relationship between a player and a game. It is the evidence of whether a player played in a game.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After a game is completed, 100% of automatic-mode players show the status dictated by the "minimum games in the last 4" rule without any manual edit.
- **SC-002**: Statuses are up to date as soon as an admin completes a game, and within 5 minutes of a scheduled game completing, as seen from the roster.
- **SC-003**: 100% of players pinned to Activo or Inactivo keep that status across any number of completed games or setting changes.
- **SC-004**: After a CSV import, 100% of imported players are on Auto and their statuses match the rule evaluated over the imported history, with no manual step.
- **SC-005**: An admin can pin or release a player's status in a single dropdown change (one action, no extra screens).
- **SC-006**: An admin can change the minimum-games value and see the roster reflect it immediately after saving, in under 30 seconds of interaction time.
- **SC-007**: Manual status edits needed to keep the roster accurate drop to zero for players who do not need an exception.
- **SC-008**: No public page shows the "Auto" mode or any change in layout compared with today.
- **SC-009**: 100% of texts on the settings section and the new dropdown option are in Spanish.

## Assumptions

- The club plays about one game per week, so the calculation runs mostly once a week; statuses are not expected to change between completed games except through admin actions (pinning, Auto, settings).
- Moving a game out of completed or deleting a game does not trigger a recalculation (FR-006); statuses are corrected by the next trigger (a game completing, a settings save, switching a player to Auto, or an import).
- The threshold is read as "two or more appearances" in the last four completed games, with 2 as the default and an allowed range of 1 to 4.
- The window of four games is fixed; only the minimum number of games is configurable.
- Only completed games count; the team's games are all games of the club regardless of tournament or competition type.
- Guest players are outside the scope of automatic status and keep their current behavior.
- Existing players are migrated to automatic mode and calculated once at release; players the club wants to keep fixed can be pinned afterwards in the admin.
- Only Admin users can access `/admin/settings`; Editors can still change a player's statusMode from the player dropdown, as they can edit players today.
- The public site is Spanish-only; "Activo", "Inactivo" and "Auto" are the Spanish labels.
- Out of scope: notifications when a status changes, history/audit screens for status changes, per-tournament activity rules, and a configurable window size.
