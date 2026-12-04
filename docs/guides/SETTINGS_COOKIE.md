# Visitor preferences cookie (`mfc-settings`)

One site cookie, `mfc-settings`, stores small **visitor preferences** (per browser, not per account) as a JSON object. Access goes through one typed composable, `useSettingsCookies()`, so every preference has a declared name and value type and nothing else can be written. Do not create other cookies for preferences and do not touch `document.cookie` or `useCookie` directly for them.

Admin-controlled settings and feature flags are a different mechanism: see [FEATURE_FLAGS.md](./FEATURE_FLAGS.md).

## Use it

```ts
const cookies = useSettingsCookies();

cookies.get(SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED); // boolean | undefined
cookies.set(SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED, true); // true if accepted
cookies.remove(SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED);
```

- `get(key)` returns the stored value, or `undefined` when it was never set.
- `set(key, value)` returns `false` and writes nothing when the key or value is not in the contract. The types stop wrong keys and values at compile time; the validators stop them at run time. `true` means accepted: saving to the browser is best effort, and if cookies are blocked the value still applies for the current page view. It never throws.
- `remove(key)` deletes one key, and clears the cookie when none remain.
- State is shared by every component (`useState`) and filled from the request cookie on first render, so server-rendered pages already reflect what the visitor chose (no flash of a dismissed element).

## The contract

`packages/frontend/src/utils/settingsCookie.ts` (pure, tested in `utils/__tests__/settingsCookie.test.ts`):

```ts
enum SettingsCookieKey {
  ACTIVE_RULE_NOTICE_DISMISSED = "activeRuleNoticeDismissed",
  INSTALL_BANNER_DISMISSED_AT = "installBannerDismissedAt",
}
interface SettingsCookieValues {
  [SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED]: boolean;
  [SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT]: number;
}
SETTINGS_COOKIE_VALIDATORS  // one type guard per key, typed over every key
parseSettingsCookie(raw)    // never throws; drops bad JSON, unknown keys, wrong value types
serializeSettingsCookie(s)  // writes only declared keys with valid values
```

| Key | Type | Meaning | Absent means |
|-----|------|---------|--------------|
| `activeRuleNoticeDismissed` | boolean | the visitor closed the "active players" notice | not dismissed (notice shown) |
| `installBannerDismissedAt` | positive integer (epoch milliseconds) | when the visitor last dismissed the install banner or hint (also set when they cancel the native install dialog) | never dismissed (banner eligible). The banner stays hidden while the value is less than 15 days old; a value 15 days old or older, in the future or of the wrong type counts as "not dismissed" |

## Add a preference

1. Add a member to `SettingsCookieKey` (enum, never a raw string).
2. Add its value type to `SettingsCookieValues`.
3. Add its validator to `SETTINGS_COOKIE_VALIDATORS` (the map is typed over every key: a missing validator does not compile).
4. Write tests first: extend `settingsCookie.test.ts` (valid value kept, wrong type dropped) and use the new key through `useSettingsCookies` in the component test.
5. Add the row to the table above.

## Cookie attributes

Path `/`, `SameSite=Lax`, one year, `Secure` over HTTPS, readable by JavaScript (the browser writes it). The value is URI-encoded JSON. Unknown keys are dropped whenever the cookie is rewritten, so keep keys stable across releases.

## What it is for, and what it is not

- **For**: functional, non-sensitive UI choices (dismissed notices, view density, a remembered tab). It is not tracking and needs no consent banner.
- **Not for**: authentication or session data, anything per account, anything private, or anything the server must trust. A visitor can edit this cookie; always validate (the parser does) and never use it for access control.

## Current users

- `UiPlayerActiveRuleNotice` (`components/ui/Player/ActiveRuleNotice.vue`): dismissing the notice stores `activeRuleNoticeDismissed: true`.
- `UiInstallBanner` (`components/ui/InstallBanner.vue`, through `usePwaInstall`): dismissing the install banner or hint stores `installBannerDismissedAt: Date.now()` (spec 038, see [PWA_INSTALL.md](./PWA_INSTALL.md)).
