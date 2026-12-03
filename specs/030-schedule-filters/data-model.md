# Data Model: Schedule Result Count and Year Filters

No database changes. No Prisma migration.

## Game (existing)
Only `date` (year membership) and `status` are read in new ways.

## Query model: games list

| Param | Type | Rules |
|-------|------|-------|
| `limit` | positive integer, optional | absent or `""` → no cap, `page` ignored; any positive integer accepted (no ceiling); `0`, negative, non-numeric → 400 |
| `page` | positive integer, default 1 | only meaningful together with `limit` |
| `year` | integer 1900–2100, optional | absent or `""` → no restriction; otherwise `[Jan 1 year, Jan 1 year+1)` UTC; invalid → 400 |

All existing filters (`status`, `result`, `tournamentId`, `opponentTeamId`, `dateFrom`, `dateTo`) are unchanged and combine with `year` by intersection.

## Response meta
`meta: { total, page, limit, totalPages }`. With no `limit`: `limit: null`, `page: 1`, `totalPages: 1`, `total` = number of games returned.

## Frontend filter state (URL)

| Filter id (URL param) | Kind | Allowed | Default (omitted from URL) |
|-----------------------|------|---------|----------------------------|
| `view` | enum | existing | `all` |
| `opponentFilter` | id | existing | `""` |
| `limit` | enum | `25`, `50`, `100`, `ALL` | `50` |
| `year` | id | loaded years as strings | `""` (Todos) |
