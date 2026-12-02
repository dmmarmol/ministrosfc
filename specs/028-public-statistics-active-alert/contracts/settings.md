# Contract: Settings resource

## `GET /api/v1/settings`
- **Auth**: optional. Admin token → every setting. Anonymous, or any non-admin token → only settings with `public: true`.
- **Headers**: `Vary: Authorization`. Anonymous: `Cache-Control: public, max-age=60`. With `Authorization`: `private, max-age=0`.
- **200** (anonymous example):
```json
{ "data": [
  { "key": "players.minActiveGames", "type": "integer", "section": "PLAYERS",
    "value": 2, "default": 2, "min": 1, "max": 4, "isDefault": true, "updatedAt": null },
  { "key": "features.statisticsPublic", "type": "boolean", "section": "FEATURE_FLAGS",
    "value": true, "default": true, "isDefault": true, "updatedAt": null }
] }
```
- **Guarantee**: the filter is a registry whitelist; a future admin-only setting is invisible to non-admins by default (`public` must be set explicitly).

## `PATCH /api/v1/settings/:key`
- Unchanged: admin only. Body `{ "value": <number|boolean> }` validated against the definition (boolean for flags, 400 with a Spanish message otherwise). Response `{ data: { key, value, isDefault, updatedAt }, recalculated? }`.

## Types
`AppSettingDTO`, `UpdateAppSettingResponse`, `SettingSection`, `AppSettingKey` from `@ministrosfc/shared`.
