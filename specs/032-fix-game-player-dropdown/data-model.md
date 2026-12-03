# Data Model: Game Player Dropdown

No persistence changes. Frontend view models only.

## PlayerOption (dropdown item)

| Field | Type | Source | Notes |
|-------|------|--------|-------|
| `value` | string | `player.id` | `value-key` |
| `label` | string | `firstName lastName` trimmed | alphabetical sort (`localeCompare`) |
| `status` | `PlayerStatus \| null` | `player.status` | status badge at the far right, shown only when set |

## Rules
- Exclude players whose id matches a `game.participants[].playerId`.
- Include both `PlayerStatus.ACTIVE` and `PlayerStatus.INACTIVE` (request `status=ALL`).
- Deduplicate by id across pages.
- Selecting an option does not change `Player.status` (spec 025 owns status).
