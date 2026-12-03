# Research: Schedule Result Count and Year Filters

No NEEDS CLARIFICATION items remained in the spec. The decisions below record what the codebase review settled.

## R1. Name and semantics of the count param
- **Decision**: reuse `limit`; absent or empty = no cap.
- **Rationale**: `limit` already exists (`paginationSchema`, `GameModel.findMany`, all callers); AGENTS.md now forbids aliases. All in-repo callers send an explicit `limit` (admin games 100, tournament page 100, home 5), so the default can change safely.
- **Alternatives**: `maxCount` (rejected: duplicates `limit`); keeping default 20 and sending a huge number for "Todos" (rejected: the model caps at 100, and the spec wants "no value = all").

## R2. Ceilings on `limit`
- **Decision**: remove the 100 (model `Math.min`) and 500 (validation) ceilings for the games list.
- **Rationale**: "Todos" must not be truncated; numeric options are 25/50/100 only, and the endpoint is public read-only with a bounded dataset.
- **Alternatives**: keep ceilings and have "Todos" send nothing (rejected: the cap would still apply silently).

## R3. Year boundaries
- **Decision**: UTC calendar year, `date >= Jan 1 00:00Z` and `< next Jan 1 00:00Z`.
- **Rationale**: `getGameYears` and `getGameYearsForPlayer` already bucket by `getUTCFullYear`, so the dropdown and the filter can never disagree. The spec edge case that said "club local year" is amended to UTC for this reason.
- **Alternatives**: a configured club timezone (rejected: new config for a one-evening edge case).

## R4. Years source for the schedule
- **Decision**: new `GET /api/v1/games/years` (all statuses); `/statistics/years` untouched.
- **Rationale**: statistics dropdowns must never list a year without results (user decision).
- **Alternatives**: a `status` param on `/statistics/years` (rejected: couples statistics to schedule needs); deriving years from the loaded games (rejected: breaks once a year filter or limit narrows the list).

## R5. URL representation of "Todos" for the count
- **Decision**: page URL `?limit=ALL`; the API request carries no `limit`.
- **Rationale**: spec 024 omits default values from the URL; the default is 50, so "Todos" needs its own marker (same pattern as `/roster?statusFilter=ALL`).
- **Alternatives**: make "Todos" the page default (cleaner URL, but heavier first load; offered to the user, not chosen).

## R6. Component split
- **Decision**: `ScheduleFilters.vue` (page-scoped) and `ui/YearSelect.vue` (reusable).
- **Rationale**: constitution V (>30-line template block) and the spec's "reusable YearSelect".
