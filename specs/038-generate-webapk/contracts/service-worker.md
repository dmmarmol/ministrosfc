# Contract: Service worker (`/sw.js`)

Scope `/`. Source `packages/frontend/service-worker/sw.ts`, built by `@vite-pwa/nuxt` (`strategies: "buildSW"`) and registered by the module (`registerType: "autoUpdate"`).

## Lifecycle

- `install`: `skipWaiting()`. Nothing is stored up front: pages and files are kept as the visitor uses them.
- `activate`: delete every cache not in `{mfc-public-v1}` (this also removes caches of older worker versions), then `clients.claim()`.

## Fetch routing (GET only; everything else passes through untouched)

| Request | Strategy | Stored when | Cache |
|---------|----------|-------------|-------|
| Navigation, same origin | network-first (3 s timeout) → stored page → offline page (generated, below). Denied paths skip the stored page and are never stored | status `200`, not redirected, and not denied | `mfc-public-v1` |
| `/_nuxt/**`, `/_i18n/**`, `/_fonts/**`, `/icons/**` (content-addressed files; `/_i18n/<hash>/es/messages.json` holds the Spanish texts, without it stored pages show raw keys) | cache-first | status `200` | `mfc-public-v1` |
| API origin `GET /api/v1/**`, no `Authorization` | network-first → cache | status `200` | `mfc-public-v1` |
| API origin `GET /api/v1/**`, with `Authorization` | network only (never stored, never served from storage) | never | none |
| Anything else | network only | never | none |

Deny list (never stored, never served from cache): `/admin/**`, `/profile/**`, `/login`, `/register`, `/auth/**`, `/logout`, `/games/*/signup`, `/api/v1/auth/**`, `/api/v1/users/**`, `/api/v1/admin/**`, `/api/v1/settings` (settings are always fresh; also needed to detect the flag).

A stored response served offline carries no extra header; the page shows the offline notice from `useOnlineStatus()`.

**Offline page**: when nothing can answer a navigation, the worker returns a self-contained HTML page (status 503, no other file needed) built by `service-worker/offline.ts` from the `offline.*` keys of `i18n/locales/es.json` ("En este momento no puedes ver datos porque estás sin conexión", with a retry button). It is not the app's own page: serving the app's HTML under another URL makes hydration fail (observed in the browser check), and the files that page needs may not be stored.

## Messages (page → worker, `postMessage`)

| `type` | Sent by | Effect |
|--------|---------|--------|
| `PURGE_STATISTICS` | settings watcher when `features.statisticsPublic` is `false` | delete entries from `mfc-public-v1` whose path starts with `/statistics`, `/players`, `/games`, `/tournaments`, or `/api/v1/statistics`, `/api/v1/players`, `/api/v1/games`, `/api/v1/tournaments` |

The message is idempotent; the worker replies nothing. If no worker controls the page, the helper does nothing.

## Pure helpers (`service-worker/rules.ts`, imported by `sw.ts` and by the tests)

`isDeniedPath(url)`, `isStorable(request)`, `isStatisticsPath(url)`, `shouldStore(response)`.
