# Data Model: Public Statistics (Feature Flag) & Active-Player Explainer

No database change: `AppSetting.value` is `Json`; a missing row means the registry default.

## Registry (in `@ministrosfc/shared`)

```text
SettingSection        PLAYERS | FEATURE_FLAGS
AppSettingKey         PLAYERS_MIN_ACTIVE_GAMES = "players.minActiveGames"
                      FEATURE_STATISTICS_PUBLIC = "features.statisticsPublic"   (new)

IntegerSettingDefinition  { key, type: "integer", section, public, default, min, max }
BooleanSettingDefinition  { key, type: "boolean", section, public, default }     (new)
AppSettingDefinition = Integer | Boolean
```

| Key | Type | Default | Section | Public | Validation |
|-----|------|---------|---------|--------|------------|
| `players.minActiveGames` | integer | 2 | PLAYERS | yes | integer 1..`PLAYER_STATUS_WINDOW_GAMES` |
| `features.statisticsPublic` | boolean | **true** | FEATURE_FLAGS | yes | boolean |

## AppSettingDTO (union, same shape discipline as today)

| Field | Integer | Boolean |
|-------|---------|---------|
| `key`, `type`, `section`, `isDefault`, `updatedAt` | yes | yes |
| `value` / `default` | number | boolean |
| `min` / `max` | number | absent |

`UpdateAppSettingResponse.data.value`: `number | boolean`.

## State transitions
- Flag: `true (default, also when no row) ⇄ false`, admin-only, immediate, no side effects beyond cache headers.
- Min games: unchanged (recalculates AUTO players in the same transaction).

## Frontend
- `usePublicSettings()` → `{ minActiveGames: ComputedRef<number>, statisticsPublic: ComputedRef<boolean> }`, defaults from the registry (2, true) on pending/failure.
- `useStatisticsAccess()` → `canViewFullStatistics = isAuthenticated || statisticsPublic`.
- `UiPlayerActiveRuleNotice`: no props.

## Settings cookie (frontend only)

Cookie `mfc-settings`, value is a JSON object serialized by `serializeSettingsCookie`.

```text
enum SettingsCookieKey      ACTIVE_RULE_NOTICE_DISMISSED = "activeRuleNoticeDismissed"

interface SettingsCookieValues {
  [SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED]: boolean
}

type SettingsCookieState = Partial<SettingsCookieValues>

validators: { [K in SettingsCookieKey]: (value: unknown) => value is SettingsCookieValues[K] }
```

| Key | Type | Meaning | Absent means |
|-----|------|---------|--------------|
| `activeRuleNoticeDismissed` | boolean | visitor closed the active-player notice | not dismissed (notice shown) |

Rules: only keys in the enum with a value that passes its validator survive a parse; writes merge into the current state; `remove(key)` deletes one key and clears the cookie when none remain. Adding a preference = one enum member, one `SettingsCookieValues` entry, one validator (the validators map is typed so a missing validator fails to compile).

`useSettingsCookies()` → `{ get, set, remove }`:
- `get<K>(key: K): SettingsCookieValues[K] | undefined`
- `set<K>(key: K, value: SettingsCookieValues[K]): boolean`  (`false` when the run-time guard rejects the value)
- `remove(key: SettingsCookieKey): void`
