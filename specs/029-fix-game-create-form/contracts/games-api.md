# Contract: Games API changes (spec 029)

Base path `/api/v1/games`. Auth and roles unchanged. Only the request bodies below change; responses are the existing `{ data: Game }` shape (with participants, as `getGameById` returns today).

## POST /games (create)

Role: EDITOR or ADMIN (unchanged).

New optional body fields:

```jsonc
{
  // ...existing fields (opponentTeamId, date, competitionType, playgroundId, maxPlayers, tournamentId, lineup...)
  "homeTeamScore": 3,            // integer >= 0; null/absent = no score
  "awayTeamScore": 1,            // integer >= 0; null/absent = no score
  "participants": [              // optional; created with the game in one transaction
    { "playerId": "<uuid>", "position": "CB", "goalsScored": 1, "assists": 0, "yellowCards": 0, "redCards": 0 }
  ]
}
```

Behavior:

- The game and all participants are created in one transaction; on any failure nothing is stored.
- `201` with the created game and its participants.
- `400 VALIDATION_ERROR` when `validateGameLineup` reports an issue (duplicate player, over the cap, goals without a team score, player goals above the team score), when a `playerId` does not exist, or when a number is not an integer ≥ 0. The message names the issue in Spanish.
- Any role allowed to create a game may send `participants`, `homeTeamScore` and `awayTeamScore`.
- `participants` absent behaves exactly as today.

## PATCH /games/:id (update)

Role: EDITOR or ADMIN (unchanged; field restrictions below).

New optional body field:

```jsonc
{
  // ...existing fields
  "participants": [ /* same item shape; the FULL desired lineup */ ]
}
```

Behavior:

- Absent → participants untouched. Present → the stored lineup becomes exactly this list: players not in the list are removed, new players are added (confirmed, position defaulted when omitted), players in both keep their row and get the position and stats from the request (an omitted `position` key leaves the stored position unchanged; an explicit `position: null` resets it to the player's default).
- Applied in the same transaction as the game fields; on any failure nothing changes.
- `homeTeamScore`/`awayTeamScore` accept `null` to clear; allowed for any role allowed to edit the game. `status` stays ADMIN only (an EDITOR or DT sending it still gets `403`).
- Allowed fields for non-admin editors (EDITOR, DT): the existing set plus `participants`, `homeTeamScore` and `awayTeamScore`.
- The same `400` validation as create; for the goals rules the stored scores are used when the request does not send them, so a lineup-only request cannot break the rule.
- `COMPLETED` games: after the transaction, player statuses are recalculated once (`game-participants-changed`), as the per-participant endpoints do.

## Unchanged endpoints

`POST /games/:gameId/participants/:participantId`, `PATCH …/position`, `PATCH …/stats`, `PATCH …/:participantId` (remove), signup and confirm routes keep their behavior. The admin game form no longer calls them.

## Frontend composable contract (`useGames`)

- `createGame(body: GameCreatePayload): Promise<Game>`: unchanged signature; `body` may now carry `participants` and scores.
- `updateGame(id, body: GameUpdatePayload): Promise<Game>`: same.
- `addGameParticipant`, `removeGameParticipant`, `updateGameParticipantStats`, `updateGameParticipantPosition` stay exported for other callers.
