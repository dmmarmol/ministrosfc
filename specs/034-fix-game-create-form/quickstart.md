# Quickstart: validate spec 034 (Fix Game Creation Form)

Prerequisites: `npm run docker:up`, `npm run dev:all`, an admin account (sign in yourself in the browser), a few players (active and inactive), and one opponent team and tournament.

## 1. Automated checks

```bash
# shared rule
cd packages/shared && npm test
# CMS: game create/update with participants and scores
cd packages/cms && npx jest tests/unit/GameService.test.ts tests/integration
# frontend: form, lineup state, header, pages
cd packages/frontend && npx vitest run src/pages/admin/games src/components/pages/admin/games tests/unit
npm run lint:all && npm run build:all
```

All must pass.

## 2. Manual walkthrough (https://localhost.ministrosfc.com:5103)

1. **Pick adds a row (US1)**: open `/admin/games/create`. In "Anotar jugador" there is only the player dropdown (no position selector above it, US4). Pick two players: both rows appear, "Participantes (2)", and the dropdown no longer offers them. In the games list no game exists yet.
2. **Remove**: remove one row; it leaves the table and is offered again.
3. **Position in the table**: change a row's position in the table; nothing is saved yet.
4. **Button placement (US2)**: the "Guardá el partido" button is at the far right of the "Programar Partido" title line, at desktop and phone widths; it is not inside the form card.
5. **One-click save**: fill the required fields, press the button once. The network tab shows one `POST /games` carrying `participants`. The game opens in the list with exactly those players and positions.
6. **Goals (US3)**: with players holding goals 1 and 1, set Ministros goals to 1 → blocked ("player goals exceed team goals"); set 2 → saves; set 3 → saves (one scorer unknown). Clear Ministros goals while a player has goals → blocked. Enter `-1` or `1.5` → rejected.
7. **Rival goals**: enter 1 for the rival; the saved game shows 3–1 in the list and detail. Leave both empty on another game: no score.
8. **Cap**: set maximum players to 2, pick 2 (dropdown disabled with the cap message), then lower the cap to 1 → saving is blocked until a row is removed or the cap is raised.
9. **Edit screen**: open an existing game, add a player, remove another, change a position and a goals value. Nothing changes until "Guardá los cambios"; reload before saving and confirm the game is unchanged; save once and confirm all changes (one `PATCH /games/:id`).
10. **Create-team detour**: pick players and goals, press "create team", create the team, come back: picks, goals and the rival goals are still there.
11. **Failure**: stop the CMS and press save: the error appears and every pick and value remains; restart and save again.
12. **Editor role**: sign in as an editor: the goals inputs are shown and work the same; changing the game's status is still not offered.

Expected outcome: picking a player makes one `GET /players/:id` and no game or participant request, and editing rows makes none; exactly one request on save; leaving without saving creates nothing.
