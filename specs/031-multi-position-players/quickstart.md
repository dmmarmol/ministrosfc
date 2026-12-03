# Quickstart: validating Multi-Position Players

Prerequisites: `npm run docker:up`, `npm run gen:prisma`, then from `packages/cms` `npx prisma migrate dev` and `npx prisma db seed`. Start with `npm run dev:all`.

## Automated

```bash
npm run test:all                                   # unit + integration, all packages
cd packages/cms && npx jest tests/integration/participation-flow.test.ts
cd packages/frontend && npx vitest run tests/unit/i18n-keys.test.ts src/components/pages/player
npm run lint:all && npm run build:all
```

Expected: all green; new tests cover the scenarios in [spec.md](./spec.md) and the endpoints in [contracts/api.md](./contracts/api.md).

## Manual (browser, `https://localhost.ministrosfc.com:5103`)

Use the dev database; the user signs in. With `NODE_ENV=development` the CMS answers public GETs with `no-cache`, so every step shows its result on the next navigation (no manual reload). Production keeps the five-minute browser cache. Create `QA Temp …` records only and delete them afterwards.

1. **Seed from default** — admin adds a player (default forward) to a scheduled game: the participant shows forward.
2. **Edit in any status** — change that participant to goalkeeper in the scheduled game, again once the game is in progress, and again after it is completed. Each save sticks; other games are unchanged.
3. **Permissions** — as a player, the position control is absent and `PATCH …/position` returns 403; with no token, or an expired one, it returns 401; with an editor or admin token it returns 200.
4. **Current position** — complete a game with the player as forward after an earlier game as goalkeeper: roster and `player/{id}` show forward; the roster position filter for forward includes them.
5. **Grouped counts** — `player/{id}` shows each played group with its count, most played first; selecting a group reveals specific positions whose counts sum to the group count; it also works with keyboard (Enter/Space) and at 320px in light and dark.
6. **Goalkeeper record** — a current forward with goalkeeper games shows games, goals conceded and clean sheets matching the scores; a player with no goalkeeper games shows no such block.
7. **Import** — import a synthetic `apariciones.csv` where a player's `Posicion` differs from their default: the file's value prevails for those games; an empty cell keeps a stored position or seeds the default; unknown values produce a warning; re-import changes nothing.

## Backfill check (after `prisma migrate deploy`)

Read-only: the script runs inside a transaction that is always rolled back.

```bash
podman exec -i ministrosfc-postgres psql -U dev -d ministrosfc_dev \
  < packages/cms/prisma/checks/participant-position-backfill.sql
```

Expected: `backfill_missing_violations`, `null_default_violations` and `default_change_violations` are all `0`.

## Rollback check

Reverting the migration drops `GameParticipant.position`; the roster still renders from `Player.position`.
