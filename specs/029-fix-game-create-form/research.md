# Research: Fix Game Creation Form (spec 029)

All items were resolved by reading the current code. No open `NEEDS CLARIFICATION`.

## R1. Why picking a player does nothing on create

- **Finding**: `GameAddParticipant.vue` calls `addGameParticipant(props.game.id, …)` and returns early when `props.game?.id` is missing. On `admin/games/create` there is no game yet, so the pick is dropped. The participants table reads `form.participants`, which the create flow never fills (it only fills `draftParticipantIds`, used for the "create team" detour).
- **Decision**: the picked players live in a staged lineup owned by the form (a client-side list). The dropdown, the table and the count all read that list. Nothing is sent to the server on pick.
- **Rationale**: matches the spec (FR-001, FR-008) and works the same on create and edit.

## R2. One request or two on save

- **Finding**: `POST /games` ignores `participants` today (`gameCreateSchema` strips it; `GameService.createGame` never creates participants). Per-participant endpoints exist (`POST /games/:gameId/participants/:participantId`, `PATCH …/position`, `PATCH …/stats`, `PATCH …/:participantId` to remove), one player per call. There is no batch endpoint.
- **Decision**: extend `POST /games` and `PATCH /games/:id` to accept an optional `participants` array and apply it with the game fields **in one database transaction**: one request, atomic. On update the array is the full desired lineup; the service diffs it against the stored participants (create the new, delete the missing, update position and stats of the kept).
- **Rationale**: a single transaction removes the half-saved cases (spec FR-011/FR-012): the game and its lineup are saved together or not at all. It avoids N sequential calls for a 14-player lineup and a new batch endpoint with its own partial-failure semantics.
- **Alternatives considered**:
  - Two requests (`PATCH /games/:id` then a new `PUT /games/:id/participants`): possible failure between them (a game saved without its lineup); needs a new endpoint and the retry UX of FR-012.
  - Fire the existing per-player endpoints in a loop after the game is created: up to 14 requests, non-atomic, slow, and order-dependent.
- **Existing endpoints**: kept unchanged (signup flows and other screens use them); the admin game form simply stops calling them.

## R3. Goals consistency rule lives in one shared place

- **Finding**: the rule (player goals sum ≤ Ministros goals; goals required when any player has goals; picked players ≤ cap) is needed in the form (instant message) and in the CMS (never trust the client).
- **Decision**: one pure function in `@ministrosfc/shared` (`validateGameLineup`) returning a list of issue codes; the frontend maps codes to Spanish messages through `t()`, the CMS maps them to a 400 validation error.
- **Rationale**: constitution VII (shared contracts, no duplicated rules). The user asked for a frontend validation; the server check is a mirror for safety.
- **Alternative rejected**: frontend-only check. Anyone calling the API directly could store inconsistent scores, which feed standings and records.

## R4. Who may set the scores

- **Finding**: today `homeTeamScore`, `awayTeamScore` and `status` are all excluded from `NON_ADMIN_ALLOWED_FIELDS`, the create schema accepts neither score, and the edit page only sends them when `authStore.isAdmin`. The game form has no score inputs.
- **Decision (confirmed by the owner)**: the two goals inputs are available to anyone who can create or edit a game. `homeTeamScore` and `awayTeamScore` join `NON_ADMIN_ALLOWED_FIELDS` together with `participants`, `POST /games` accepts the scores, and the edit page sends them for every role. `status` stays admin-only.
- **Rationale**: a result is entered together with the lineup that played; making editors hand it to an admin defeats the one-click save. Keeping `status` admin-only keeps the rule for when a game counts as played.
- **Consequence**: existing tests that assert scores are forbidden for non-admins (for example in `tests/integration/game-dt-permissions.test.ts`) change with it.

## R5. Participant rows need player details before saving

- **Finding**: `UiPlayerSelect` emits only the player id. The table needs name, nickname, jersey number, type and default position.
- **Decision**: when a player is picked, fetch `GET /players/:id` once (`usePlayers().fetchPlayerById`) and store a small snapshot in the staged row. The dropdown's own list (`useStatisticsAvailablePlayers`) only carries id, name and status, so it cannot supply jersey number, nickname or type. This is one read per pick; no game or participant request is made.
- **Alternatives considered**: refetch the whole game after each pick (impossible on create); store only ids and fetch lazily per render (flicker and N calls).

## R6. Staged state and the "create team" detour

- **Finding**: `gameCreationDraft` (sessionStorage) already survives the detour but stores only `participantIds`.
- **Decision**: extend the draft to store the staged rows (player snapshot, position, stats) and the two goals values, so the detour keeps everything (spec edge case and FR-018). Old drafts with only `participantIds` stay readable (treated as rows with default position and no stats, resolved by id).

## R7. Removing the immediate-save plumbing

- **Finding**: `GameParticipantsFields.vue` stats and `ParticipantPositionCell.vue` position each call the API on change; `GameParticipantRemoveModal.vue` removes through the API and says "Esta acción no se puede deshacer"; `useAdminGamesStore` holds `selectedParticipantId`/modal state and a cap getter based on the saved game.
- **Decision**: those cells edit the staged row only; removing a row is a local action (reversible until save, so no irreversible-action modal); the cap check reads the staged count and the form's cap value. The remove modal, its store state and its page wiring are deleted as dead code. The store keeps `selectedGame` for the edit page.
- **Rationale**: spec FR-005/FR-008; leaving the modal would warn "irreversible" about a reversible action.

## R8. Save button placement

- **Decision**: a new header component renders the title and the save button on one row (button at the far right). The form gets an `id` and the button uses the HTML `form` attribute (`type="submit" form="game-form"`), so it can sit outside the `<form>` element without scripting; Enter/validation behavior stays native. The in-card submit is removed; Cancel stays in the card.
- **Rationale**: constitution V (page decomposition: header is a named block) and no duplicate submit logic.

## R9. Internationalization and design

- **Decision**: new visible strings go through `t()` under a new `adminGameForm.*` group in `es.json` (admin screens are not fully converted yet, but new strings must not add debt). Admin screens use the existing Nuxt UI look; no sheet tokens are involved.

## R10. Cache and side effects

- `GameService.invalidateCache()` after the transaction (as every game mutation does). When the saved game is `COMPLETED`, `PlayerStatusService.recalculateSafely("game-participants-changed")` runs once, as it does for participant changes today. Player statistics caches are invalidated for the affected players.
