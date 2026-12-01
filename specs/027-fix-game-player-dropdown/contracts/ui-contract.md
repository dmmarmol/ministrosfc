# UI & Data Contracts

## `GET /api/v1/players` (existing, unchanged)
- Query used: `status=ALL`, `limit=500`, `page=1..totalPages`.
- Response fields used: `data[].id, firstName, lastName, status`; `totalPages`.

## `useStatisticsAvailablePlayers(status?, enabled?)`
- `status` accepts `PlayerStatus | typeof OPTION_FILTER_ALL | null`. `null` keeps ACTIVE; `ALL` fetches every status, all pages.
- Returns `availablePlayers: { value, label, status }[]` sorted by label, plus `pending` (boolean) and `error` (the `useAsyncData` error ref).

## `UiPlayerSelect` (`components/ui/Player/Select.vue`)
- Props: `items: (SelectItem & { status?: PlayerStatus | null })[]`, `modelValue?: string`, `placeholder?: string`, `loading?: boolean`, `error?: boolean`, `disabled?: boolean`.
- Emits: `update:modelValue(string)`; cleared emits `""` as today.
- Slots rendered: `#item-label` → name on the left and `UiPlayerStatusBadge` at the far right (skipped if no status); the closed field shows the name only; `#empty` → i18n text (or the error text when `error` is set).
- Attrs (`id`, `class`, `title`, `aria-label`) fall through to `USelectMenu`.

## i18n keys (`es.json`)
- `playerSelect.placeholder`, `playerSelect.empty`, `playerSelect.loading`, `playerSelect.error`.

## `UiPositionSelect` (`components/ui/Position/Select.vue`)
- Every option renders `UiPositionLabel` in `#item-leading` and the readable name in `#item-label`; the closed field shows the label with the name (also with `size="sm"` inside table rows).
- Props and emits unchanged.
