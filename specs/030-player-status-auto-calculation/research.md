# Research: Automatic Player Status Calculation

All unknowns from the Technical Context are resolved here. Findings come from reading the current code.

## R1. How to model manual vs. automatic

- **Decision**: add `Player.statusMode` (`AUTO | MANUAL`) and keep `Player.status` as the displayed value.
- **Rationale**: public reads, the `[status]` index, status filters and the shared `PlayerStatus` enum keep working untouched. The admin dropdown maps `Activo = MANUAL+ACTIVE`, `Inactivo = MANUAL+INACTIVE`, `Auto = AUTO`.
- **Alternatives**: a boolean (`statusLocked`) is smaller but less readable and not extensible; a nullable `statusOverride` forces every read to compute an effective status and touches filters and indexes.

## R2. Where the recalculation hooks in

- **Findings**: a game becomes COMPLETED in two places only: `GameService.updateGame` (`data.status = dto.status`, around `GameService.ts:194`) and `GameStatusTransitionJob` (`updateMany` IN_PROGRESS to COMPLETED). The job runs at startup and from `syncGameStatusesIfStale`, a request-driven throttle (5 min window) on GET requests, so there is no timer. The existing stats recalculation only runs when scores are sent, so the status trigger must not reuse that condition.
- **Decision**: one `PlayerStatusService` called from both places, detecting the transition by comparing the previous and new status in `updateGame`, and once per batch (not per game) in the job.
- **Rationale**: a single rule implementation and no divergence between manual and scheduled completion. The job's request-driven cadence means "right after completion" is effectively "on the next game read within 5 minutes" for scheduled completions, which satisfies SC-002 (immediate for admin completions, within 5 minutes for scheduled ones). The club plays about one game per week, so the recalculation runs about once a week and no extra scheduler is needed.
- **Alternatives**: a database trigger (hidden, not testable with Jest, bypasses cache invalidation); recalculating lazily on read (adds cost to the hottest public queries).

## R3. What "played" and "last four" mean in the data

- **Findings**: `GameParticipant` has `confirmationStatus` (`NOT_RESPONDED | CONFIRMED | DECLINED`), `playerId` nullable, and unique `[gameId, playerId]`. Admin-added participants are created `CONFIRMED`. `Statistics.appearances` exists but is aggregated per player/tournament and populated by a separate recalculation, so it is not a reliable per-game source. `Game` has `date`, `status`, `endDate`.
- **Decision**: appearances = CONFIRMED participants with non-null `playerId` in the 4 latest COMPLETED games by `date desc, createdAt desc`.
- **Rationale**: matches the clarified definition and reads one authoritative per-game table. One `groupBy playerId` over the 4 game ids is cheap.
- **Alternatives**: `Statistics.appearances` (aggregated, not windowed); `minutesPlayed > 0` (often null in imported history).

## R4. Settings storage

- **Findings**: there is no settings table or config module storing editable values; `routes/config.ts` returns static capability flags only. Existing import job state shows the project is comfortable with small Prisma tables.
- **Decision**: `AppSetting { key String @id, value Json, updatedAt, updatedById? }` plus a code registry in `@ministrosfc/shared` (key, type, default, min, max). Missing row = default.
- **Rationale**: future settings need no migration; validation and form rendering share one definition; defaults live in code so a fresh database works.
- **Alternatives**: a single-row `Settings` table with typed columns (migration per setting); environment variables (not admin-editable); Redis only (not durable).

## R5. Admin UI integration

- **Findings**: the admin player form uses `UiPlayerStatusSelect` (`components/ui/Player/Status/Select.vue`), which is also used by public statistics pages and the list filter (`includeAll`). The form posts `FormData` including `status`. The admin layout sidebar is a hardcoded list of `UButton`s and the admin area is not i18n-converted yet. Admin pages declare `definePageMeta({ layout: "admin", middleware: "auth", requiresAuth: true, requiresRole: ... })`.
- **Decision**: new admin-only `PlayerStatusSelectionSelect` rather than extending the shared select; `PlayerForm` sends `status` and `statusMode`; new page `pages/admin/settings.vue` with `requiresRole: "admin"`; new strings go through `t()` with keys in `es.json` (new files are i18n-clean even though neighbors are not).
- **Rationale**: avoids "Auto" leaking into public components (FR-010) and avoids regressions on the filters.
- **Alternatives**: an `includeAuto` prop on the existing select (couples public and admin concerns).

## R6. Status endpoint compatibility

- **Findings**: `PATCH /api/v1/players/:id/status` accepts `{ status }`, guarded by `requireRole("DT")` with DT limited to guests, and calls `deactivatePlayer`/`reactivatePlayer`.
- **Decision**: keep the route; body becomes `{ statusMode: "AUTO" }` or `{ statusMode: "MANUAL", status }`; a legacy `{ status }` is treated as MANUAL. AUTO on a guest returns 422.
- **Rationale**: no breaking change for existing clients, DT guest handling is preserved.

## R7. CSV import behavior

- **Findings**: `importJugadores` writes `status: mapPlayerStatus(row[status])`. `CsvImportService.parseAndImport` composes jugadores → canchas → historial → apariciones in order.
- **Decision**: write `statusMode = AUTO` for imported registered players regardless of the CSV value (guests MANUAL); call `recalculate()` once after `importApariciones` succeeds, before returning; a failed import skips it.
- **Rationale**: the rule needs appearances, which exist only after the last stage.

## R8. Existing data and release

- **Decision**: migration adds the column with default `AUTO` and sets guests to `MANUAL`; a backfill script (same pattern as `backfill-game-slugs.ts`) runs the one-time recalculation; it is idempotent and documented in the deployment guide.
- **Alternatives**: computing statuses in SQL inside the migration (duplicates the rule); recalculating at app startup (wakes the scale-to-zero database on every boot, which the project explicitly avoids).

## R9. Constitution gates

Reviewed Principles I–VIII; all pass (see plan.md). The CMS domain-type rule applies: new Zod schemas and internal row types go under `packages/cms/src/types/settings/` and `types/players/`, not inline in routes.
