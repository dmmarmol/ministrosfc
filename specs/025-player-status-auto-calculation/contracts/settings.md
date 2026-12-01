# Contract: Settings endpoints

Base path `/api/v1/settings`. **Admin only**: anonymous gets 401; Editor, DT, Player get 403.

## GET `/settings`

**200**:

```json
{
  "data": [
    {
      "key": "players.minActiveGames",
      "type": "integer",
      "value": 2,
      "default": 2,
      "min": 1,
      "max": 4,
      "isDefault": true,
      "updatedAt": null
    }
  ]
}
```

Every registry entry is returned, with its stored value or the default (`isDefault: true`). Labels are not served by the API; the frontend takes them from `es.json`.

## PATCH `/settings/:key`

**Body**: `{ "value": 3 }`

| Rule | Result |
| --- | --- |
| Unknown `key` | 404 `SETTING_NOT_FOUND`: "No se encontró la configuración." |
| Value not an integer, or outside `min..max` | 400 validation error: "La cantidad mínima de partidos debe ser un número entero entre 1 y 4." |
| Valid | value stored with `updatedById`; for `players.minActiveGames` all AUTO registered players are recalculated before responding |

**200**:

```json
{
  "data": { "key": "players.minActiveGames", "value": 3, "isDefault": false, "updatedAt": "2026-12-01T12:00:00.000Z" },
  "recalculated": { "toActive": 0, "toInactive": 4 }
}
```

If the recalculation fails the response is 500 and the stored value is rolled back (single transaction), so the page never shows a value the roster does not reflect.

## Frontend contract

- Route `/admin/settings`, `definePageMeta({ layout: "admin", middleware: "auth", requiresAuth: true, requiresRole: "admin" })`.
- Sidebar link "Configuración" visible only to Admin.
- Each registry entry renders as a labelled field; the minimum-games field shows the label "Cantidad mínima de partidos para que un jugador se considere activo", a numeric input restricted to 1–4, a Spanish validation message and a Spanish success/error toast.
- After a successful save the page refetches `GET /settings` before confirming.
