# Contract: Service worker (`/sw.js`)

Scope `/`. Source `packages/frontend/service-worker/sw.ts`, built by `@vite-pwa/nuxt` (`strategies: "buildSW"`) and registered by the module (`registerType: "autoUpdate"`).

## Lifecycle

- `install`: precache the build assets through Workbox, open `mfc-shell-v1`, add `/offline` and the icons, then `skipWaiting()`.
- `activate`: delete every cache not in `{mfc-shell-v1, mfc-public-v1}`, then `clients.claim()`.

## Fetch routing (GET only; everything else passes through untouched)

| Request | Strategy | Stored when | Cache |
|---------|----------|-------------|-------|
| Navigation, same origin, not in the deny list | network-first (3 s timeout) → cache → `/offline` | status `200`, not redirected | `mfc-public-v1` |
| `/_nuxt/**`, `/icons/**` | cache-first | status `200` | `mfc-public-v1` |
| API origin `GET /api/v1/**`, no `Authorization` | network-first → cache | status `200` | `mfc-public-v1` |
| API origin `GET /api/v1/**`, with `Authorization` | network only (never stored, never served from storage) | never | none |
| Anything else | network only | never | none |

Deny list (never stored, never served from cache): `/admin/**`, `/profile/**`, `/login`, `/register`, `/auth/**`, `/logout`, `/games/*/signup`, `/api/v1/auth/**`, `/api/v1/users/**`, `/api/v1/admin/**`, `/api/v1/settings` (settings are always fresh; also needed to detect the flag).

A stored response served offline carries no extra header; the page shows the offline notice from `useOnlineStatus()`. When nothing can answer a navigation, the worker serves `/offline` ("En este momento no puedes ver datos porque estás sin conexión").

## Messages (page → worker, `postMessage`)

| `type` | Sent by | Effect |
|--------|---------|--------|
| `PURGE_STATISTICS` | settings watcher when `features.statisticsPublic` is `false` | delete entries from `mfc-public-v1` whose path starts with `/statistics`, `/players`, `/games`, `/tournaments`, or `/api/v1/statistics`, `/api/v1/players`, `/api/v1/games`, `/api/v1/tournaments` |

The message is idempotent; the worker replies nothing. If no worker controls the page, the helper does nothing.

## Pure helpers (`service-worker/rules.ts`, imported by `sw.ts` and by the tests)

`isDeniedPath(url)`, `isStorable(request)`, `isStatisticsPath(url)`, `shouldStore(response)`.
