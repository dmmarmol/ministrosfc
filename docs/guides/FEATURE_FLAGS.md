# Feature flags

A **feature flag** is a boolean setting an admin can turn on or off at runtime from **Admin → Configuración → Feature flags**, with no deployment. It is not a separate mechanism: flags are entries of the same settings registry that drives the rest of the admin settings (spec 025), so the same endpoint, storage, validation and admin page serve them (spec 028).

Read this before adding a flag, gating a route or a page with one, or touching `GET /api/v1/settings`.

## How it fits together

| Piece | Where |
|-------|-------|
| Registry (keys, defaults, sections, visibility) | `packages/shared/src/types/settings.ts` (`AppSettingKey`, `SettingSection`, `APP_SETTING_DEFINITIONS`) |
| Storage | `AppSetting` table (`value` is `Json`); only overrides are stored |
| Read and write API | `GET /api/v1/settings`, `PATCH /api/v1/settings/:key` (`packages/cms/src/routes/settings.ts`) |
| Reading a flag on the server | `SettingsService.isEnabled(key)` (`packages/cms/src/services/SettingsService.ts`) |
| Guarding a read-only route | `requireAuthUnlessFeature(key)` (`packages/cms/src/middleware/feature-access.ts`) |
| Reading flags in the frontend | `usePublicSettings()` (`packages/frontend/src/composables/usePublicSettings.ts`) |
| Gating a page | page meta `publicWhenFlag` (`packages/frontend/src/middleware/auth.ts`) |
| Deciding what a screen shows | a small access composable, e.g. `useStatisticsAccess()` |
| Admin UI | `components/pages/admin/settings/` (`SettingsList`, `SettingBooleanField`, `settingI18n.ts`) |

## The registry entry

```ts
{
  key: AppSettingKey.FEATURE_STATISTICS_PUBLIC, // "features.statisticsPublic"
  type: "boolean",
  section: SettingSection.FEATURE_FLAGS,        // groups it under "Feature flags"
  public: true,                                 // returned to non-admins by GET /settings
  default: true,                                // value when no row is stored
}
```

- **Default**: a missing row means the default. Only an explicit stored value differs. A flag's default is a product decision: `features.statisticsPublic` defaults to **on**, so statistics are public unless an admin turns them off.
- **Visibility**: `GET /api/v1/settings` returns every setting to admins and only the entries with `public: true` to everyone else (anonymous or signed-in), in the same response shape. Settings are admin-only unless `public: true` is set. Set `public: true` only when a public screen needs the value to decide what to show. The response carries `Vary: Authorization` and is cached `public, max-age=60` for anonymous callers, `private` when an `Authorization` header is sent.
- **Writes**: `PATCH /api/v1/settings/:key` is admin-only. A boolean flag accepts a strict boolean (`1` and `"true"` are rejected with a Spanish message from `SETTING_INVALID_MESSAGES`).

## Rules

1. **A flag may only open read-only (`GET`) routes.** Never gate a route that creates, changes or deletes data with a flag, and never use a flag to remove the authentication of a mutating route. Tests must assert that mutating routes stay protected in both flag states.
2. **The server is the authority.** The frontend only decides what a screen shows; the API enforces the real flag on the data. A failed or stale client read of a flag can change a screen but never what an endpoint returns. Frontend reads fall back to the registry default.
3. **Never take a flag from the request** (headers, query, body). Read it with `SettingsService.isEnabled`.
4. **Read the flag once per request.** `requireAuthUnlessFeature` stores it in `res.locals.featureEnabled`; handlers use that for their cache policy (`featureCacheControl(enabled)`: `public, max-age=300` when on, `private, max-age=300` when off) instead of reading it again.
5. **Use enums, not strings**, for keys (`AppSettingKey`) and sections (`SettingSection`).
6. Flag changes apply on the next request, with up to the cache window (5 minutes for statistics) of lag on cached public responses.

## Add a new flag: checklist

1. **Shared**: add the key to `AppSettingKey` and a `boolean` definition to `APP_SETTING_DEFINITIONS` with `section: SettingSection.FEATURE_FLAGS`, an explicit `public` and a `default`. Rebuild shared (`npm run build -w @ministrosfc/shared`).
2. **CMS validation message**: add `SETTING_INVALID_MESSAGES[AppSettingKey.YOUR_FLAG]` in `packages/cms/src/types/settings/queries.ts` (the record is typed over every key, so `tsc` fails until you do; the admin scope map in step 5 behaves the same way).
3. **CMS enforcement**: protect the read-only routes with `requireAuthUnlessFeature(AppSettingKey.YOUR_FLAG)` (public while on, sign-in while off), or call `SettingsService.isEnabled` in the service when the flag changes behavior rather than access. Choose the cache header with `featureCacheControl`.
4. **Frontend**: read it through `usePublicSettings().isFeatureEnabled(key)`; if several screens ask the same question, add a small composable (`useStatisticsAccess` is the model). For a page that is public only while the flag is on, declare `definePageMeta({ middleware: "auth", requiresAuth: true, publicWhenFlag: AppSettingKey.YOUR_FLAG })` (keep the layout and every other field the page needs).
5. **Admin UI**: add `ADMIN_SETTING_I18N_SCOPE[AppSettingKey.YOUR_FLAG]` in `settingI18n.ts` and the messages `adminSettings.<scope>.label` and `.help` in `packages/frontend/i18n/locales/es.json`. The flag appears in the "Feature flags" section automatically.
6. **Tests** (write them first):
   - **Update the tests that enumerate the whole registry** (they list every setting for an admin): `packages/cms/tests/integration/settings.test.ts` ("lists the registry with the defaults", "returns every setting to an admin", and the public-subset lists if the flag is `public`), `packages/cms/tests/unit/SettingsService.test.ts` ("lists every registry entry") and `packages/frontend/src/components/pages/admin/settings/__tests__/SettingsList.test.ts`.
   - CMS integration: `GET /settings` includes it for anonymous callers when `public: true` (and not otherwise); `PATCH` stores `true`/`false` and rejects other types; the guarded routes return 200 anonymously with no row (default), with a stored value matching the default, and the opposite behavior with the other value; `Cache-Control` follows the flag; **mutating routes next to them stay protected**.
   - CMS unit: the guard calls `authenticate` or `optionalAuthenticate` according to `SettingsService.isEnabled`, and propagates read errors.
   - Frontend: the access composable for each combination (signed in or not, flag on or off); the page meta behavior in `tests/middleware/auth.test.ts`; `tests/unit/page-access-policy.test.ts` keeps `publicWhenFlag` out of admin, profile, onboarding and signup pages (extend its allow-list for new flagged pages).
7. **Docs**: add the flag to the table below and mention user-visible behavior in `CHANGELOG.md`.

## Current flags

| Key | Label (admin) | Default | Public | What it controls |
|-----|---------------|---------|--------|------------------|
| `features.statisticsPublic` | Hacer públicas las estadísticas | on | yes | Team and rival statistics endpoints (`/team/summary`, `/team/by-year`, `/team/by-tournament`, `/team/by-rival`, `/team/rivals/:rivalId`, `/players/:id/rivals`) and the statistics pages: public while on, sign-in required while off. Other statistics endpoints are always public. |

## Related

- Visitor-side preferences (per browser, not per account) are a different thing: see [SETTINGS_COOKIE.md](./SETTINGS_COOKIE.md).
- Spec: `specs/028-public-statistics-active-alert/`.
