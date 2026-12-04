# Data Model: Installable App and Install Banner

No database, API or shared-type change. All state is browser-side.

## Install banner dismissal (cookie)

- **Where**: `mfc-settings` cookie, key `installBannerDismissedAt` (`SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT`).
- **Type**: positive integer, epoch milliseconds (validator: `Number.isInteger(v) && v > 0`).
- **Absent means**: never dismissed (banner eligible).
- **Written by**: tapping dismiss on the banner or hint; cancelling the native install dialog.
- **Cooldown**: `INSTALL_BANNER_COOLDOWN_MS = 15 * 24 * 60 * 60 * 1000`. Hidden while `0 <= now - value < cooldown`. A value in the future (clock change, tampering) is treated as not dismissed.
- **Never removed by code** (it simply ages out); the cookie's one-year lifetime is longer than the cooldown.

## Install availability (in-memory, `useState`)

| Field | Type | Meaning |
|-------|------|---------|
| `deferredPrompt` | `BeforeInstallPromptEvent \| null` | captured event; `prompt()` can be called once, then it is cleared |
| `installed` | boolean | standalone display mode, or `appinstalled` fired this session |
| `mode` | `"native" \| "hint" \| "none"` | derived (research D3) |
| `visible` | boolean | derived: `mode !== "none"` and not `installed` and not cooling down and not dismissed this view |

State transitions: `none → native` (event captured) · `native → installed` (accepted + `appinstalled`) · `native|hint → hidden` (dismiss) · any → `installed` (standalone).

## Service-worker caches

| Cache | Content | Wiped by |
|-------|---------|----------|
| `mfc-shell-v1` | `/offline`, icons | worker upgrade (name change) |
| `mfc-public-v1` | public navigations, `/_nuxt/**`, API GETs sent without a sign-in token | `PURGE_STATISTICS` (statistics URLs), worker upgrade |

There is no private cache: a request sent with an `Authorization` header is never stored.

## Manifest

Static document, see [contracts/web-app-manifest.md](./contracts/web-app-manifest.md).
