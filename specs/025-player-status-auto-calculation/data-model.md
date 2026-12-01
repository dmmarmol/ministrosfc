# Data Model: Automatic Player Status Calculation

## Enum `PlayerStatusMode` (new, Prisma + `@ministrosfc/shared`)

| Value | Meaning |
| --- | --- |
| `AUTO` | `Player.status` is owned by the recalculation |
| `MANUAL` | `Player.status` was pinned by an admin and is never recalculated |

## `Player` (changed)

| Field | Type | Notes |
| --- | --- | --- |
| `status` | `PlayerStatus` (`ACTIVE`/`INACTIVE`) | Unchanged. Displayed everywhere |
| `statusMode` | `PlayerStatusMode` | New. DB default `AUTO`. Guests are always `MANUAL`. Serialized only for Editor+ requests |

Index: add `@@index([statusMode])` (the recalculation filters on `statusMode` and `playerType`).

State rules:

| Event | statusMode | status |
| --- | --- | --- |
| Registered player created | `AUTO` | Result of the next recalculation (initial `ACTIVE` placeholder until then) |
| Guest player created | `MANUAL` | `ACTIVE` as today |
| Admin picks Activo / Inactivo | `MANUAL` | the picked value |
| Admin picks Auto | `AUTO` | recalculated immediately |
| Game completes, setting saved, import ends | unchanged | rewritten only when `statusMode = AUTO` and playerType is registered |
| Admin sends AUTO for a guest | rejected (422) | unchanged |

## `AppSetting` (new)

| Field | Type | Notes |
| --- | --- | --- |
| `key` | `String @id @db.VarChar(100)` | Must exist in the shared registry |
| `value` | `Json` | Validated against the registry definition on write |
| `updatedAt` | `DateTime @updatedAt` | |
| `updatedById` | `String?` (relation to `User`, `onDelete: SetNull`) | Who saved it last |

A missing row means "use the registry default".

## Setting registry (code, `@ministrosfc/shared/src/types/settings.ts`)

| Key | Type | Default | Min | Max | Spanish label (es.json) |
| --- | --- | --- | --- | --- | --- |
| `players.minActiveGames` | integer | 2 | 1 | 4 | Cantidad mínima de partidos para que un jugador se considere activo |

Constants: `PLAYER_STATUS_WINDOW_GAMES = 4` (not a setting).

## Derived data (not stored)

For one recalculation run:

- `windowGames`: ids of the up-to-4 most recent games with `status = COMPLETED`, ordered by `date desc, createdAt desc`.
- `appearances[playerId]`: count of `GameParticipant` rows with `confirmationStatus = CONFIRMED` in `windowGames`.
- `isActive(player) = appearances[playerId] >= minActiveGames` (0 when absent).

## Relationships

- `AppSetting.updatedById` → `User.id` (optional).
- Recalculation reads `Game` → `GameParticipant` → `Player`; it writes only `Player.status`.

## Migration `20261201120000_player_status_mode_app_settings`

1. Create enum `PlayerStatusMode`.
2. `ALTER TABLE "Player" ADD COLUMN "statusMode" "PlayerStatusMode" NOT NULL DEFAULT 'AUTO'`; `CREATE INDEX` on it.
3. `UPDATE "Player" SET "statusMode" = 'MANUAL' WHERE "playerType" = 'GUEST'`.
4. Create table `AppSetting` with the foreign key to `User`.

Statuses are recalculated afterwards by `backfill-player-status.ts`.
