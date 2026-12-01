# CMS API Architecture Overview

## Lucid Chart

In this Lucid Chart the user can visualize the following schema: [Chart](https://lucid.app/lucidchart/eed127de-3e96-4dbe-8bad-78bf27e0d5b6/edit?beaconFlowId=F74764F875B6FEBC&invitationId=inv_004ef9c1-cb82-427f-a113-4aa489d0c905&page=0_0#)

## Entry Point

`src/main.ts` boots the API in this order:

1. Validate environment variables.
2. Connect to database (Prisma).
3. Start background job for game status transitions.
4. Create Express app via `createApp()`.
5. Start HTTP server.
6. Handle graceful shutdown (`SIGINT`/`SIGTERM`).

## Layered Request Flow

```text
HTTP Request
  -> Middleware stack
  -> Route handler
  -> Service layer
  -> Model layer
  -> Prisma client
  -> PostgreSQL
```

## App Bootstrap and Middleware

`src/config/server.ts` configures Express and mounts all `/api/v1/*` routes.

Typical middleware pipeline:

- CORS + JSON parsing + pino HTTP logging
- Rate limiting
- Authentication (`authenticate` / `optionalAuthenticate`)
- Role checks (`requireRole`)
- Access guards (`requireEditorAccess`, `requireAdminAccess`): one middleware that verifies the Bearer token and then the role
- Validation (Zod)
- Global error handler (last)

## Route Organization

All routes are grouped in `src/routes` and mounted under `/api/v1`.

- `/health` -> `health.ts`
- `/auth` -> `auth.ts`
- `/players` -> `players.ts`
- `/teams` -> `teams.ts`
- `/games` -> `games.ts`
- `/games/:gameId/participants` -> `participants.ts`
- `/tournaments` -> `tournaments.ts`
- `/statistics` -> `statistics.ts`
- `/profile` -> `profile.ts`
- `/admin/users` -> `users.ts`
- `/onboarding` -> `onboarding.ts`
- `/playgrounds` -> `playgrounds.ts`
- `/address` -> `address.ts`
- `/import` -> `import.ts`

## Access Guards

`src/middleware/access-guards.ts` exports `requireEditorAccess` (EDITOR and ADMIN) and `requireAdminAccess` (ADMIN only). Each is a single middleware array that composes `authenticate` (401 when the `Authorization: Bearer` token is missing, malformed, invalid or expired) and `requireRole` (403 when the role is too low), so a route declares its policy in one place:

```ts
router.patch("/:participantId/position", requireEditorAccess, validate(schema), handler);
```

To protect another admin endpoint, replace its inline `authenticate, requireRole("EDITOR")` pair with the guard. The acting user always comes from the verified token (`req.user`), never from the request body. The participant routes `POST /:participantId` and `PATCH /:participantId/position` already use it; the other admin routes still use the inline pair and can be moved one at a time.

## Player Positions (spec 026)

- `GameParticipant.position` stores the position played in one game; `Player.position` is the default used to seed new appearances.
- `PlayerModel.currentPositions` derives the current position (latest COMPLETED + CONFIRMED appearance with a position, else the default) in one SQL query. It feeds `currentPosition` on `GET /players`, `GET /players/:id` and the statistics tables, and the `position` filter of `GET /players` applies to it (the filtered list is paginated in memory so `total` describes the filtered set).
- `GET /statistics/players/:id/positions` returns the counts per position group (with per-position detail) and the goalkeeper record (`awayTeamScore` is the goals conceded because the home score is always Ministros FC).
- Caching: the positions response is cached in Redis as `cache:stats:player:<id>:positions`, covered by the per-player invalidation. `PATCH …/position` invalidates the player, statistics and game caches; an import flushes Redis. `GET /players` and the statistics routes also send `Cache-Control: max-age=300`, so a browser can show the previous position for up to five minutes after a change. This is accepted in production. In local development (`NODE_ENV=development`) `setCacheControl` (`src/utils/http-cache.ts`) replaces public caching with `no-cache`, so the browser revalidates through the ETag and edits show on the next navigation; every route sets its policy through that helper.

## Player Status and Settings (spec 025)

- `Player.status` (ACTIVE | INACTIVE) is what every screen shows. `Player.statusMode` (AUTO | MANUAL) says who owns it: AUTO is recalculated, MANUAL was pinned by an admin and is never recalculated. Guests are always MANUAL.
- `PlayerStatusService` (`src/services/PlayerStatusService.ts`) owns the rule: a registered AUTO player is ACTIVE when they are a CONFIRMED participant in at least `players.minActiveGames` (default 2) of the four most recent COMPLETED games by date. `recalculate(reason, tx?)` runs 4 queries (minimum, window games, one `groupBy`, two `updateMany` limited to rows that change), is idempotent and logs `{ reason, windowGameIds, minActiveGames, toActive, toInactive }`. `recalculateSafely(reason)` never throws and is what game-side triggers call, so a failure cannot stop a game from completing.
- Triggers: `GameService.updateGame` when a game enters COMPLETED; `GameStatusTransitionJob` once per batch; `GameService.add/removeParticipant*` and `ParticipationService.removeParticipant/adminModifyParticipant` on COMPLETED games; `SettingsService.update`; `PlayerService.setStatusSelection` for Auto; the CSV import handler once after the appearances. Moving a game out of COMPLETED, or deleting one, does not trigger it (accepted, see the spec).
- `PATCH /players/:id/status` takes `{ statusMode: "AUTO" }` or `{ statusMode: "MANUAL", status }` (legacy `{ status }` = MANUAL); AUTO for a guest is 422 `PLAYER_STATUS_AUTO_NOT_ALLOWED`. The mode, the status and the recalculation commit in one transaction.
- Settings: a registry in `@ministrosfc/shared` (`APP_SETTING_DEFINITIONS`: key, default, min, max) plus the `AppSetting` table, which stores only overrides. `GET /settings` and `PATCH /settings/:key` are Admin only (`requireAdminAccess`). `SettingsService.update` stores the value and recalculates in one transaction, so a failed recalculation rolls the value back. `AppSettingModel.getValueOrDefault` is how `PlayerStatusService` reads the minimum; the dependency direction is `SettingsService -> PlayerStatusService -> AppSetting model`.
- `hideStatusMode` (`src/middleware/hide-status-mode.ts`) removes `statusMode` from every JSON response unless the caller is an EDITOR or ADMIN, and sets `Vary: Authorization`.
- Release: `npm run backfill:player-status` (`src/jobs/backfill-player-status.ts`) calculates statuses once after the migration (see `docs/guides/DEPLOYMENT.md`).

## Handler Pattern (Controller-in-Route)

This project does not use a separate controller layer. Route files contain the handlers directly:

- Parse/validate input (Zod)
- Call service methods
- Return JSON response
- Forward errors to `next(err)`

## Service Layer

Business logic lives in `src/services`.

Main services include:

- `AuthService`
- `UserService`
- `UserApprovalService`
- `PlayerService`
- `GameService`
- `ParticipationService`
- `TournamentService`
- `StatisticsService`
- `ProfileService`
- `PlaygroundService`
- `OpponentTeamService`
- `AddressSearchService`
- `OnboardingService`
- `CsvImportService`

## Model Layer

Data access wrappers in `src/models` encapsulate Prisma operations:

- `User`
- `Player`
- `Game`
- `GameParticipant`
- `Tournament`
- `Playground`
- `OpponentTeam`
- `Statistics`

## Prisma and Database Access

- Prisma client singleton is defined in `src/config/database.ts`.
- Services/models import this shared client directly.
- This forms the persistence path: Service -> Model -> Prisma.

## Background Jobs

- `src/jobs/GameStatusTransitionJob.ts` runs on startup and, throttled, on game reads (`GameStatusSync.ts`).
- Purpose: transition game statuses automatically based on time and rules; after games turn COMPLETED it triggers one player status recalculation per batch.

## Supporting Utilities and Config

Utilities (`src/utils`):

- `logger.ts` (Pino)
- `error-codes.ts`
- `object-storage.ts`
- `slug.ts`

Config (`src/config`):

- `env-validation.ts`
- `auth.ts`
- `redis.ts`
- `database.ts`

## Suggested Lucidchart Blocks

For the diagram, model these components:

1. API Entry (`main.ts`)
2. Express App (`config/server.ts`)
3. Middleware Layer
4. Route Layer (`routes/*`)
5. Service Layer (`services/*`)
6. Model Layer (`models/*`)
7. Prisma Client (`config/database.ts`)
8. PostgreSQL
9. External Systems (Redis, Object Storage, Address API)
10. Background Jobs (`jobs/*`)
