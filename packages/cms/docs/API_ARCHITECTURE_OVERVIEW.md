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
- `/games` -> `games.ts` (list: `limit` absent or empty means every match and `page` is ignored, `year` filters by UTC calendar year; `GET /games/years` lists the years of all games; query schema in `types/games/queries.ts`)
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
- `GET /players/:id/games` (EDITOR or ADMIN, `private, no-store`) lists the player's CONFIRMED games for the admin edit page: the most recent `limit` (25, 50, 100 or `ALL`) ordered by `sort` (`desc` or `asc`). `PATCH /players/:id` takes an optional `games` JSON field (changed rows only) written in one transaction with the player fields; EDITOR may send only `games` and is held to the game status guard (403 on IN_PROGRESS and COMPLETED games), player fields and photo need ADMIN. See `specs/039-admin-games-played-by-player/contracts/player-games.md`.
- `PATCH /players/:id/status` takes `{ statusMode: "AUTO" }` or `{ statusMode: "MANUAL", status }` (legacy `{ status }` = MANUAL); AUTO for a guest is 422 `PLAYER_STATUS_AUTO_NOT_ALLOWED`. The mode, the status and the recalculation commit in one transaction.
- Settings: a registry in `@ministrosfc/shared` (`APP_SETTING_DEFINITIONS`: key, type `integer` or `boolean`, section, `public`, default, and min/max for integers) plus the `AppSetting` table, which stores only overrides. `GET /settings` returns every setting to an ADMIN and only the `public: true` ones to everyone else (anonymous or not), in the same shape, with `Vary: Authorization` (see Feature flags below); `PATCH /settings/:key` is Admin only (`requireAdminAccess`). `SettingsService.update` stores the value and recalculates in one transaction, so a failed recalculation rolls the value back. `AppSettingModel.getValueOrDefault` is how `PlayerStatusService` reads the minimum; the dependency direction is `SettingsService -> PlayerStatusService -> AppSetting model`.
- `hideStatusMode` (`src/middleware/hide-status-mode.ts`) removes `statusMode` from every JSON response unless the caller is an EDITOR or ADMIN, and sets `Vary: Authorization`.
- Release: `npm run backfill:player-status` (`src/jobs/backfill-player-status.ts`) calculates statuses once after the migration. It is idempotent and runs per environment, independently. The Fly image has no `ts-node` (dev dependency), so on the machines run the compiled job instead of the npm script:
  - DEV: `flyctl ssh console --app ministrosfc-cms-dev -C "node packages/cms/dist/jobs/backfill-player-status.js"`
  - PROD: `flyctl ssh console --app ministrosfc-cms -C "node packages/cms/dist/jobs/backfill-player-status.js"`
  - Local: `npm run backfill:player-status -w @ministrosfc/cms`. Full runbook in `docs/guides/DEPLOYMENT.md` (section 9).

## Feature Flags and Statistics Access (spec 028)

- A feature flag is a `boolean` setting in the `FEATURE_FLAGS` section; admins toggle it in `/admin/settings`. Full guide: `docs/guides/FEATURE_FLAGS.md`.
- `features.statisticsPublic` ("Hacer públicas las estadísticas") defaults to **on** (no stored row = on). `SettingsService.isEnabled(key)` returns the stored boolean or the registry default.
- `requireAuthUnlessFeature(key)` (`src/middleware/feature-access.ts`) guards GET routes: flag on → `optionalAuthenticate` (public); flag off → `authenticate` (401 without a token). It stores the value it read in `res.locals.featureEnabled`, and handlers pick the cache policy with `featureCacheControl` (`public, max-age=300` on, `private, max-age=300` off). The flag is never read from the request.
- It protects exactly six statistics routes: `/team/summary`, `/team/by-year`, `/team/by-tournament`, `/team/by-rival`, `/team/rivals/:rivalId`, `/players/:id/rivals`. The other statistics routes (`/players`, `/players/:id`, `/players/:id/positions`, `/top-scorers`, `/tournaments/:id`, `/years`) are always public.
- A flag only ever opens read-only routes. No route that creates, changes or deletes data is affected by a flag; `tests/integration/statistics/public-access.test.ts` asserts it.
- `GET /settings` is the single read endpoint for settings: admins get everything, others the `public` subset (`players.minActiveGames`, `features.statisticsPublic`); it is cached `public, max-age=60` for anonymous callers and `private, max-age=0` when an `Authorization` header is sent.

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
