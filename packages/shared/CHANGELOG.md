# Changelog — @ministrosfc/shared

All notable changes to this package will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/).

---

## [Unreleased]

### Added

- `GamesSort`, `PlayerGameRow`, `PlayerGamesQuery`, `PlayerGameUpdate`, `PlayerGamesResponse` and `PLAYER_GAME_STAT_MAX` (99) for the games played by a player (spec 039).

- `GameListQuery.year` (UTC calendar year of the game date); `PaginationMeta.limit` is `number | null` (`null` when the request sent no `limit`).

- `GameParticipantInput`, and `validateGameLineup` with `GameLineupIssue` (duplicate player, over the cap, goals without a team score, player goals above the team score) shared by the admin form and the CMS.
- Boolean settings (feature flags): `BooleanSettingDefinition`, `SettingSection` (`PLAYERS`, `FEATURE_FLAGS`), `AppSettingKey.FEATURE_STATISTICS_PUBLIC` (default `true`), a `public` visibility field on every setting definition, and `isBooleanSettingDefinition` / `isIntegerSettingDefinition` guards.

### Changed

- `GameCreatePayload.participants` is now `GameParticipantInput[]` (it was the read model), and `GameCreatePayload`/`GameUpdatePayload` carry `homeTeamScore` and `awayTeamScore` as `number | null`; `GameUpdatePayload` gains `participants`.
- `AppSettingDTO` is now a union of integer and boolean settings (with `section`); `UpdateAppSettingResponse.data.value` is `number | boolean`.

---

## [0.21.0] - 2026-12-01

### Summary

Part of the 0.21.0 release (automatic player status). See the root [CHANGELOG.md](../../CHANGELOG.md) for the full picture.

### Added

- `PlayerStatusMode`, `PlayerStatusSelection`, `PlayerStatusChangePayload`, `PLAYER_STATUS_SELECTION_AUTO` and an optional `Player.statusMode` (admin responses only).
- `settings.ts`: `AppSettingKey`, `APP_SETTING_DEFINITIONS` registry, `findAppSettingDefinition`, `PLAYER_STATUS_WINDOW_GAMES` and the `AppSettingDTO` / `UpdateAppSettingResponse` contracts.

---

## [0.20.1] - 2026-12-01

### Summary

Part of the 0.20.1 release (CSV import keep-alive and log redaction). Version bump only; see the root changelog for the full release.

---

## [0.20.0] - 2026-12-01

### Summary

Part of the 0.20.0 release (club logo, favicon and ticket watermark). Version bump only; see the root changelog for the full release.

---

## [0.19.0] - 2026-12-01

### Summary

Part of the 0.19.0 release (per-game positions, spec 026). See the root changelog for the full release.

### Added

- `PositionGroup`, `POSITION_GROUP`, `POSITION_GROUP_ORDER` and `positionGroupOf()`; wing-backs (RWB, LWB) are midfielders.
- `PlayerPositionsResponse`, `PositionGroupCount`, `PositionCount`, `GoalkeeperRecord`, `ParticipantPositionUpdateDTO`; `currentPosition` on `Player`/`PlayerPublic` and `position` on game participants and roster entries.

---

## [0.17.0] - 2026-11-28

### Summary

Version aligned with the 0.17.0 release; no changes in this package. See the root changelog for the full release.

---

## [0.16.0] - 2026-11-25

### Summary

Minor release for spec 023: tournament record types now match the API. See the root changelog for the full release.

### Added

- `TournamentWithRecord`: a tournament row plus its `ministrosRecord`.

### Fixed

- `MinistrosRecord` matches what the API returns (removed the never-sent `tournamentId` and `points`); `TournamentStatsResponse` reuses it.

---

## [0.13.0] - 2026-11-23

### Summary

Minor release: removes `CompetitionType.SEASON`, adds list and pagination types, and fixes date/time input conversion.

### Added

- `PaginationMeta`, `PaginatedResponse`, `PlayerListQuery`, `GameListQuery` and `competitionTypeLabels`.

### Fixed

- `formatDateInput` and `formatTimeInput` convert UTC datetimes to local time so editing a game no longer shifts it by the UTC offset on each save.

### Removed

- `CompetitionType.SEASON` and its "Temporada" label.

## [0.12.0] — 2026-05-03

### Added

- `RegistrationStatus` enum (`PENDING_APPROVAL | APPROVED | DENIED`) and `ApprovalDecisionType` enum (`APPROVE_NO_MERGE | APPROVE_WITH_MERGE`) in `src/types/user.ts`.
- `NotificationRecipient`, `NotificationSender`, and `NotificationSenderFactory` interfaces in new `src/types/notification.ts` — transport-agnostic contract for approval-flow email notifications.
- `PendingApprovalQueueItem`, `RelatedPlayerSuggestion`, `OrphanPlayerItem`, and `MergeResolution` DTOs in new `src/types/approval.ts` — shared API contract between CMS approval endpoints and frontend review UI.
- `OPTION_FILTER_ALL` constant (`"ALL"`) in `src/constants/players.ts` for position filter dropdowns that include an all-positions option.

### Changed

- No public API additions were required in this release; package version advanced to keep the shared workspace aligned with the monorepo `0.11.0` release.
- Shared player/position contracts continue to serve as the source of truth for the CMS import/auth flows and the frontend runtime.

## [0.10.0] — 2026-04-21

### Added

- `positionMap`: `Position` enum → short code string (e.g. `Position.CF → "CF"`). Moved from `@ministrosfc/cms` csv-import helpers.
- `spanishPositionMap`: Spanish informal position names (lowercase) → `Position` enum. Moved from `@ministrosfc/cms` csv-import helpers.
- `TeamStatPeriodDTO`, `TeamSummaryHeaderDTO`, `PlayerStatRowDTO`, `CsvImportResultDTO` types for team and player statistics API contracts.

---

## [0.9.0] — 2026-04-16

### Changed

- `formatDate`, `formatDateTime`, `formatTime` (date formatting) and `getInitials` (string initials) moved from frontend-local utils into `src/utils/datetime.ts` and `src/utils/strings.ts` and re-exported from the package. Deleted `packages/frontend/src/utils/formatDate.ts` and `initials.ts`.

---

## [0.8.1] — 2026-04-13

### Added

- `toISOWithOffset`: utility for consistent ISO 8601 datetime with timezone offset formatting (used by game create/edit API payloads).

---

## [0.8.0] — 2026-04-13

### Added

- `DEFAULT_MAX_PLAYERS` constant and shared game/player constants; tightened participant typing around position values.

---

## [0.7.0] — 2026-04-07

### Added

- `Playground`, `PlaygroundCreateDTO`, `PlaygroundUpdateDTO` types.

---

## [0.6.4] — prior

### Added

- `PlayerProfileResponse` and `UpdatePlayerProfilePayload` types migrated from frontend.

---

## [0.6.3] — prior

### Added

- Jersey number utility helpers (`src/utils/jersey.ts`).

---

## [0.6.0] — prior

### Added

- `UserRole` enum, password validation schema (`src/validation/password.ts`).
- User types updated: `firstName`/`lastName` split (replacing `name`), `googleSubjectId` field.
- Initial package: `Player`, `PlayerPublic`, `PlayerCreateDTO`, `PlayerUpdateDTO`, `PlayerStatus`, `PlayerType`, `Position`, `Foot`, `Contact`, `Game`, `GameParticipant`, `Tournament`, `OpponentTeam`, `User` types and related DTOs.
