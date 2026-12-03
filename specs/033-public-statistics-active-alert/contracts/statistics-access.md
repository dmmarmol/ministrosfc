# Contract: Statistics endpoint access

All `/api/v1/statistics/*` routes are `GET` only. This feature changes who may call six of them and nothing else.

| Endpoint | Flag off (admin turned it off) | Flag on (default) |
|----------|----------|---------|
| `/players`, `/players/:id`, `/players/:id/positions`, `/top-scorers`, `/tournaments/:id`, `/years` | public (unchanged) | public (unchanged) |
| `/team/summary`, `/team/by-year`, `/team/by-tournament`, `/team/by-rival`, `/team/rivals/:rivalId`, `/players/:id/rivals` | 401 without a token; `private, max-age=300` | anonymous OK; `public, max-age=300` |

- The flag is `features.statisticsPublic`, read server-side per request: stored value, or the registry default (on) when no row exists. The backend never takes the flag from the client.
- **No mutating route changes**: every `POST`, `PATCH`, `PUT` and `DELETE` keeps its current guard regardless of the flag. Tests assert this for the routes next to the statistics ones (players, games, participants, settings).
- Responses must contain aggregates and display names only (no email, user id, phone or private profile data).
