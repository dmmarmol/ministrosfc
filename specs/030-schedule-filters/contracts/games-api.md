# Contract: Games API changes (spec 030)

Envelope is the standard `{ data, meta? }` / `{ success: false, error, statusCode }`.

## GET /api/v1/games (changed, public, optional auth)

New and changed query params:

| Param | Before | After |
|-------|--------|-------|
| `limit` | default 20, max 500 (model clamps to 100) | optional; absent or empty = all matching games; positive integer, no ceiling |
| `year` | n/a | optional 4-digit year; absent or empty = all years |

Examples:

- `GET /api/v1/games?status=COMPLETED&limit=25` → at most 25 games, newest first
- `GET /api/v1/games?status=COMPLETED` → every completed game, `meta.limit = null`
- `GET /api/v1/games?status=COMPLETED&limit=&year=2025` → every completed game dated in 2025
- `GET /api/v1/games?limit=0` → 400
- `GET /api/v1/games?year=banana` → 400

Order is unchanged (date descending). Cache: `public, max-age=300` as today.

## GET /api/v1/games/years (new, public)

Registered before `/:id`.

```json
{ "data": [2027, 2026, 2025, 2024] }
```

- Distinct UTC years of all games, any status, newest first.
- Empty array when there are no games.
- `Cache-Control: public, max-age=300`.

## GET /api/v1/statistics/years (unchanged)

Completed games only.
