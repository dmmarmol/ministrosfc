# Quickstart: validating automatic player status

Run after implementation. Details of payloads are in [contracts/](./contracts/) and fields in [data-model.md](./data-model.md).

## Prerequisites

```bash
npm run docker:up                      # PostgreSQL + Redis
cd packages/cms && npx prisma migrate dev
npm run gen:prisma
npm run backfill:player-status -w @ministrosfc/cms   # one-time calculation for existing players
npm run dev:all
```

Use the dev database. Prefix any records you create with `QA Temp` and delete them afterwards (see AGENTS.md Manual QA).

## Automated checks

```bash
npm run test -w @ministrosfc/cms       # rule, service, triggers, settings, import
npm run test -w @ministrosfc/frontend  # select, form, settings page, nav
npm run lint:all && npm run build:all
```

Expected: all green, coverage on the new code at or above 80%.

## Manual scenarios (browser at https://localhost.ministrosfc.com:5103)

The user signs in; do not type passwords.

1. **Auto follows participation (US1)**: with 4 completed games, mark a registered Auto player as a confirmed participant in exactly 2 of them; complete a new game without them in it. Expect Activo in the admin list and the public roster. Repeat with exactly 1 appearance; expect Inactivo.
2. **Pin and release (US2)**: open that player, choose Inactivo, complete another game; the status stays Inactivo. Choose Auto; the status updates immediately to the calculated value and the dropdown shows Auto plus the resulting badge.
3. **Settings (US3)**: open `/admin/settings` as Admin. Confirm the Spanish label and value 2. Save 3: Auto players with 2 appearances become Inactivo, pinned players do not change. Try 0, 5 and 2.5: each is blocked with a Spanish message. Sign in as Editor: the sidebar link is absent and `/admin/settings` is denied.
4. **Import (US4)**: import a synthetic CSV set; every imported registered player shows Auto and statuses match the imported history; the log shows exactly one `reason: "csv-import"` recalculation.
5. **Public views (US5)**: browse roster, statistics and a player page; only Activo/Inactivo appear, never "Auto". Check `GET /api/v1/players` unauthenticated has no `statusMode` key.
6. **Scheduled completion**: let a game pass its end time, trigger a games read (the sync runs at most once per 5 minutes), and confirm the log shows `reason: "game-transition-job"` once for the batch and the roster updates within that window.
7. **Participant correction**: as Admin, remove a confirmed participant from a COMPLETED game and confirm the log shows `reason: "game-participants-changed"` and statuses follow.

## Idempotence check

Run the backfill script twice; the second run logs `toActive: 0, toInactive: 0`.
