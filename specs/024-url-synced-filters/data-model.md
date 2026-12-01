# Data Model: URL-Synced Filters

No database or API change. The model is the in-browser description of filters and the URL they produce.

## FilterDefinition

| Field | Type | Meaning |
|-------|------|---------|
| `id` | string | Control id and query param name (also the DOM `id`) |
| `kind` | `"text" \| "enum" \| "id"` | Text is free input; enum has a closed option set; id is validated against async options |
| `defaultValue` | string or reactive getter | Value used when the param is absent or invalid; never written to the URL |
| `allValue` | string, optional | The "all" option value (`OPTION_FILTER_ALL` or `""`); it is the filter's implicit default, and writing it removes the param |
| `allowed` | readonly string[], optional | Option set for `enum` |
| `visibleWhen` | boolean (reactive), optional | When false the param is ignored on read and never written |
| `debounceMs` | number, optional | Text only; default 300 |
| `resetsPage` | boolean, optional | Changing it removes the `page` param |

### Validation rules

- Repeated params: the first value wins.
- Text: trimmed; empty or whitespace-only is treated as absent.
- Enum: value must be in `allowed` (case-sensitive), else `defaultValue`.
- Id: kept as raw text until options load, then checked for membership (research R4).
- A rejected value is removed from the URL with a `replace` navigation.

### State transitions

```text
URL absent/invalid ──> default value (param omitted)
URL valid          ──> control shows value
control set(value) ──> value is default or all ? remove param : write param
route changes (back/forward, link) ──> getter re-reads ──> control and data refresh
```

## FilterGroup

A page-level collection of `FilterDefinition`s created with `useUrlFilters`.

| Field | Meaning |
|-------|---------|
| `filters` | map of `id` to writable binding |
| `activeCount` | number of filters currently non-default (drives a "clear filters" control) |
| `reset()` | removes every owned param in one navigation, leaving unrelated params |
| `query` | read-only object of the non-default values, ready to pass to the API |

## FilteredViewLink

The shareable unit: `pathname` plus the query string made only of non-default filter values and untouched foreign params (`redirect`, `page`, `limit` where applicable). Two views with the same non-default values produce the same link regardless of the order the user changed them (keys are written in definition order).

## Page inventory with definitions

| Page | id (param) | kind | default | all value | Notes |
|------|-----------|------|---------|-----------|-------|
| `/roster` | `search` | text | `""` | `""` | |
| `/roster` | `positionFilter` | enum (`Position`) | `""` | `""` | Client-side filter |
| `/roster` | `statusFilter` | enum (`PlayerStatus` + all) | signed out: `ACTIVE`; signed in: `OPTION_FILTER_ALL` | `OPTION_FILTER_ALL` | Open to everyone; accepts `ACTIVE`, `INACTIVE`, `ALL`. Signed out: bare `/roster` shows "Activos", "Todos" writes `?statusFilter=ALL`. Signed in: bare `/roster` shows "Todos", `?statusFilter=ALL` is cleaned. Entry links are plain `/roster` |
| `/schedule` | `view` | enum (`all`,`upcoming`,`past`) | `all` | n/a | |
| `/schedule` | `opponentFilter` | id | `""` | `""` | Options from `/opponent-teams` |
| `/tournaments` | `formatFilter` | enum (`CompetitionType`) | `""` | `""` | |
| `/players/[id]` | `year` | enum/year | `""` | `""` | Already in URL |
| `/statistics/*` | `year`, `tournament`, `rivalId`, `playerId`, `playerStatus`, `playerSearch`, `playgroundId` | mixed | per `useStatsFilters` | per helper | Re-based on `useUrlFilter`, same names |
| `/admin/players` | `search` | text | `""` | `""` | |
| `/admin/players` | `statusFilter` | enum | `OPTION_FILTER_ALL` | `OPTION_FILTER_ALL` | |
| `/admin/players` | `posFilter` | enum (`Position`) | `OPTION_FILTER_ALL` | `OPTION_FILTER_ALL` | |
| `/admin/games` | `status` | enum (`GameStatus`) | `OPTION_FILTER_ALL` | `OPTION_FILTER_ALL` | Existing name |
| `/admin/games` | `result` | enum (`GameResult`) | `OPTION_FILTER_ALL` | `OPTION_FILTER_ALL` | Existing name |
| `/admin/games` | `opponentTeamId` | id | `OPTION_FILTER_ALL` | `OPTION_FILTER_ALL` | Existing name; "all" removes the param |
| `/admin/users/pending-approvals` | `search`, `orphanSearch` | text | `""` | `""` | Existing |
| `/admin/users/pending-approvals` | `page`, `limit` | number | `1`, `20` | n/a | Existing; `page` resets on filter change |

Rule: a filter's `defaultValue` may be reactive (a viewer-dependent default such as the roster status). The param is removed whenever the chosen value equals the *current* default, and an incoming param equal to the current default is cleaned. For a filter whose "all" option is the default, absent param, `?x=ALL` and the "all" selection are one state. For a filter whose default is not "all" (roster status signed out), "all" is a normal non-default value and is written explicitly. A filter without an "all" option (schedule `view`) uses `defaultValue` only.
