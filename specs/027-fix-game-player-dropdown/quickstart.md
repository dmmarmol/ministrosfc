# Quickstart: Validate the Player Dropdown

## Prerequisites
```bash
npm run docker:up && npm run dev:all
```
Seed data with at least one INACTIVE player not in a target game.

## Automated
```bash
cd packages/frontend && npx vitest run src/composables src/components/ui src/components/pages/admin/games
npm run lint:all
```
Expect: composable requests `status=ALL` and pages through results; `UiPlayerSelect` renders label + name; `GameAddParticipant` lists inactive players and hides participants.

## Manual (https://localhost.ministrosfc.com:5103, user signs in)
1. Open `/admin/games/{id}` and open "Anotar jugador".
2. Confirm active and inactive players appear, each with a position label before the name (name only if no position).
3. Type part of a name: the list filters.
4. Add an inactive player: appears in participants; status unchanged.
5. Fill the game: control disabled, "cupo máximo" message shown.
6. Check `/statistics/players` filters still default to active players.
