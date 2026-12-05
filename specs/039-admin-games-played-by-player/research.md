# Research: Admin Player Edit with Games Played

No `NEEDS CLARIFICATION` remained after the spec session. These are the design decisions, each checked against the current code.

## 1. Where the list comes from

- **Decision**: new `GET /api/v1/players/:id/games`, authenticated, EDITOR or above, never cached publicly.
- **Rationale**: `GET /players/:id` is public and cached for 5 minutes, and per-game stats must not leak into it. `GET /games/:id` returns one game's whole lineup, not one player's history.
- **Alternatives**: extend `GET /players/:id` with an `extend` flag (rejected: public cache, mixed concerns); fetch every game and filter in the browser (rejected: pages through all games and ignores `limit`).

## 2. Which rows, which order

- **Decision**: rows are participations with `confirmationStatus = CONFIRMED`. The most recent N games by game date are selected (ties broken by game id), then displayed by `sort` (`desc` newest first by default, `asc` oldest first). `limit` accepts 25, 50, 100 or `ALL` (same options as the schedule).
- **Rationale**: matches the clarified spec; `limit` keeps the project's naming rule (no `pageSize`/`take`); `sort` is a separate parameter because `page`/`limit` cannot carry order.
- **Alternatives**: oldest N (rejected in clarification); a `page` parameter (not needed: the dropdown, not page buttons, is the requested control).

## 3. How one save covers the player and many games

- **Decision**: `PATCH /api/v1/players/:id` accepts an optional `games` field (JSON array in the existing multipart body). `PlayerService.updatePlayer` applies the player fields and the game rows inside one `prisma.$transaction`; any failure rolls everything back.
- **Rationale**: FR-008 and FR-010 forbid partial writes. Two requests (player, then games) can leave the player saved and the games not. The route already parses the multipart body, so the extra field is cheap.
- **Alternatives**: two sequential requests with compensation (rejected: partial state); one new combined endpoint (rejected: duplicates the player PATCH and photo handling).
- **Photo upload**: runs against external storage outside the database transaction. All game changes are validated before the upload, and if the transaction still fails the new photo is deleted again (analysis F3).

## 4. Roles

- **Finding**: `requireRole("ADMIN")` guards `PATCH /players/:id`, while the edit page only requires EDITOR, so an editor can open the page but cannot save it today.
- **Decision**: guard the route with `EDITOR`; inside, a request that carries player fields or a photo still needs ADMIN (403 otherwise), while a request with only `games` is allowed for EDITOR. Eliminar stays admin-only.
- **Status guard (analysis F1)**: a non-admin changing a row of an IN_PROGRESS or COMPLETED game gets 403, the same rule as the game page (`assertParticipantsEditable`, shared in `services/lineupRules.ts`). ADMIN bypasses it. In practice an editor can only edit rows of scheduled games here.
- **Editor UI (analysis F2)**: for non-admins the player form is read-only and the page sends only `games`.
- **Rationale**: honors FR-016 (editors use the page) without widening who can change player data.
- **Spec note**: the spec's assumption "editors and admins can use the page" now holds for the list and game rows; changing player details stays admin-only, as today.

## 5. Keeping the game rules

- **Finding**: `GameService.updateGame` calls `validateGameLineup` (no duplicate players, cap, and the sum of player goals must not exceed `homeTeamScore`). Editing one player's goals can break the last rule.
- **Decision**: for every affected game, merge the new row into that game's stored participants and run the same validator; reject with the existing message and a 400. Reuse, do not copy, the helper. A game that later triggers the same recalculation as the game page does (`PlayerStatusService.recalculateSafely("game-participants-changed")` when the game is COMPLETED) and the same cache invalidation (`PlayerService`, `GameService`).
- **Alternatives**: skip the check (rejected: statistics would disagree with the score).

## 6. Position handling

- **Decision**: rows carry `position` as `Position | null`; `null` resets to the player's default as on the game page (`GameParticipantInput` semantics). The dropdown is the existing `UiPositionSelect`.
- **Rationale**: same meaning in both screens; no new enum.

## 7. Frontend state

- **Decision**: `usePlayerGames` keeps fetched rows and a `drafts` map keyed by game id. Rows shown are the fetched row overlaid with its draft; changing `limit` or `sort` refetches but never clears drafts, and drafts for rows that scroll out of view still go in the save payload. The payload contains only drafts that differ from the fetched row.
- **Rationale**: FR-004a/FR-013 and the "edit then change Cantidad" edge case.
- **Alternatives**: store drafts inside each row component (rejected: lost on unmount); refetch after every edit (rejected: violates "nothing stored until save").

## 8. Header and form

- **Decision**: reuse `GameFormHeader` (its `formId` and `cancelTo` props already exist) for the title row; give `PlayerForm` a `formId` and `hideSubmit` so the edit page submits it from the header while the create page keeps its own button. Eliminar stays in the form's `buttons` slot.
- **Rationale**: same look and behavior as the game page with the smallest change.
- **Note**: the saving label comes from the game form's i18n key; if that wording is judged game-specific, move it to `common.*` in the same change.

## 9. "Cantidad" control

- **Decision**: extract the schedule's `<select id="limit">` into `components/ui/LimitSelect.vue` (options 25, 50, 100, `OPTION_FILTER_ALL`) and use it in `ScheduleFilters.vue` and the new filters.
- **Rationale**: spec says "same dropdown"; one component keeps options and label identical (constitution V).

## 10. Players list status bug

- **Finding**: `pages/admin/players/index.vue` omits `status` when the filter is `ALL`; the CMS (`routes/players.ts:132`) then defaults a missing `status` to ACTIVE, while it treats the literal `ALL` as "no filter".
- **Decision**: send `status` always (including `ALL`). Do not change the CMS default: other consumers rely on ACTIVE-by-default.
- **Alternatives**: change the CMS default (rejected: public site and imports depend on it); hide "Todos" (rejected: spec wants it to work).
