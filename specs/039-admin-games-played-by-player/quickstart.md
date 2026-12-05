# Quickstart: validating the feature

Prerequisites: `npm run docker:up`, `npm run gen:prisma`, `npm run dev:all`, a seeded database with a player who has several CONFIRMED games (and at least one pending or declined). Sign in yourself as an admin at `https://localhost.ministrosfc.com:5103`; never type passwords for the user.

## Automated

```bash
npm test --workspace @ministrosfc/shared
npm test --workspace @ministrosfc/cms -- players
npm test --workspace @ministrosfc/frontend -- admin/players
```

Contracts and rules under test: [contracts/player-games.md](./contracts/player-games.md), [data-model.md](./data-model.md).

## Manual scenarios

1. **List and order (US1)**: open `/admin/players/<id>` for that player. The right box (below the form on a narrow window) lists confirmed games newest first, each with a game link, position and four stats. The pending/declined game is absent. Switch the order dropdown: rows reverse, same games.
2. **Cantidad (US1)**: with more games than 25, "25" shows the 25 most recent; "Todos" shows all. `?limit=` and `?sort=` appear in the address and survive a reload; defaults stay out of the URL.
3. **Creation page (US1)**: `/admin/players/create` shows no games box.
4. **Edit and save (US2, US3)**: change a position and a stat in two rows, edit the player's nickname, press Guardá los cambios at the top right. Reopen the page and each game's edit page: all values are stored.
5. **Cancelar (US3)**: edit, press Cancelar: nothing changed.
6. **Drafts survive filters (edge)**: edit a row, change Cantidad so the row disappears, save: the edit is stored.
7. **Failure keeps edits (US3)**: stop the CMS, press save: error shown, edits still on screen, nothing stored; restart and save again.
8. **Goals rule (US2)**: raise a player's goals above the game's team score: save is rejected with the goals message and no row (including the nickname) changed.
9. **Invalid stats (US2)**: negative, decimal and empty values cannot be saved.
10. **Roles (FR-012, FR-016)**: as an editor, the box and game rows work and saving only game rows succeeds; Eliminar is hidden; changing a player field is refused. As an admin, Eliminar works as before.
11. **Status filter (US4)**: open `/admin/players` with no query: filter reads "Todos los estados" and inactive players are listed. Choose Activos/Inactivos, reload: list matches. Return to "Todos los estados": all players again.
12. **Statistics (SC-003)**: after saving, the team and player statistics show the new totals.

Clean up any `QA Temp ...` records you create.
