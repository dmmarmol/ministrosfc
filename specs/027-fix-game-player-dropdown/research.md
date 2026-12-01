# Research: Game Player Dropdown

## D1: Where does the bug come from?
- **Decision**: `GameAddParticipant.vue` calls `useStatisticsAvailablePlayers(PlayerStatus.ACTIVE)`.
- **Rationale**: Confirmed in code; the composable passes `status=ACTIVE` to `GET /api/v1/players`.
- **Alternatives**: Filtering client-side after fetching all: unnecessary, the API already filters.

## D2: How to request every player
- **Decision**: Call `GET /api/v1/players?status=ALL` (`OPTION_FILTER_ALL`, accepted by the CMS filter schema) with `limit=500` (API max) and follow `totalPages` until exhausted.
- **Rationale**: One status-agnostic request replaces today's two parallel capped requests (200 each, silently truncating). Paging satisfies FR-002 for any club size.
- **Alternatives**: Keep ACTIVE+INACTIVE merge (two calls, still truncates at 200); raise the API cap (backend change, not needed).

## D3: Get the position without a new endpoint
- **Decision**: Read `currentPosition` already returned by the list endpoint (PlayerService cache v5 "adds currentPosition") and add it to the composable's items.
- **Rationale**: No CMS change; matches spec assumption "position as already exposed". Confirm the field is present in the list payload during implementation.
- **Alternatives**: `position` (default position) field: stale for multi-position players (spec 026).

## D4: Component strategy
- **Decision**: Extend `components/ui/Player/Select.vue` (`UiPlayerSelect`) instead of creating `PlayerDropdown`.
- **Rationale**: Avoids two player selects; user said "create if not exist". Follow `Position/Select.vue`: `USelectMenu` with `value-key`, `#item-leading` → `UiPositionLabel`, `#item-label` → name, `#leading` for the selected value, search on, `resolveSelectedValue` for updates.
- **Alternatives**: New `PlayerDropdown.vue` (duplicate), inline markup in `GameAddParticipant` (violates decomposition rule).

## D5: Other consumers
- **Decision**: Keep the composable's default (null/undefined → ACTIVE) and `ACTIVE`/`INACTIVE` behavior; statistics filters unchanged. Admin game passes `OPTION_FILTER_ALL`.
- **Rationale**: FR-010.

## D6: States
- **Decision**: Empty state via `USelectMenu` `#empty` slot with an i18n string; loading via `status` from `useAsyncData` shown as the control's `loading`.
- **Rationale**: Edge cases for no players and in-flight/failed fetch.

## D7: Why the position dropdown on participant rows rendered its labels badly (US4)
- **Decision**: The cause was reproduced in the browser on `/admin/games/{id}`. `UiPositionLabel` draws itself with the `--sheet-*` tokens (ink, paper, line colors), and those tokens are only defined under `.sheet-world`. Nuxt UI renders select menus in `<body>`, outside `.sheet-world`, so inside every menu the tokens were empty: the label lost its dark block and colored bottom edge and showed as plain bold text. The closed field also showed only the readable name, with no label.
- **Fix**: `.sheet-portal` in `src/assets/sheet.css` carries the same token blocks (light and dark) without the page background or type; `Position/Select.vue` and `Player/Select.vue` put it on their menu content. Both selects render label and name together in the closed field through the default slot.
- **Rationale**: One scope class fixes every menu that draws sheet-token components and keeps the palette in one place. Declaring tokens on `:root` would leak the sheet world to non-sheet pages.
- **Alternatives**: Not portaling the menu (risks clipping inside table cells); hex fallbacks in the label (breaks dark mode and the no-hex rule); a `#leading` slot for the closed field (overlapped the text, since the label is wider than the padding the menu reserves).
- **Resolved**: `PlayerForm.vue` rendered `UiPlayerSelect` for "Invitado por" without passing `items`, so that list was empty. The select now loads its own players (T022), and the form uses it.
