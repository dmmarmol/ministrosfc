# Data Model: spec 037

No database, API or shared-type change. The "entities" below are frontend-only values.

## IndexingRule
- `INDEXABLE_PATHS`: readonly list of exact paths allowed to be indexed (initially `/schedule`, `/tournaments`).
- `isIndexable(pathname)`: true only for an exact allowlisted path (trailing slash ignored); everything else, including unknown and future paths, is false.
- `ROBOTS_NOINDEX`: `noindex, nofollow, noarchive, nosnippet`.
- Validation: allowlist entries start with `/`, contain no wildcard, and none of them may be a protected path (guarded by a test).

## ShareRequest
- `title`: string (player full name, or the page title).
- `url`: absolute address = public origin + current `fullPath` (includes query string).
- Outcomes: `shared` (native sheet completed), `cancelled` (dismissed, silent), `copied` (fallback, success toast), `failed` (error toast).

## NavigationLoadingState
- `isLoading`: boolean exposed to the spinner.
- Transitions: idle → pending (path change, after ~200 ms) → idle (page finished, navigation error/cancel, or 15 s safety timeout). Query-only or hash-only navigations: no transition.
