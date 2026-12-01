# Contract: URL filter composables

UI contract for the frontend composables that every filtered page uses. Signatures describe behaviour, not implementation.

## `useQueryParams()` (extended, `src/composables/useQueryParams.ts`)

| Method | Behaviour |
|--------|-----------|
| `get(key)` | Current string value, `""` if absent. If the key is repeated, the first value. |
| `set(key, value, opts?)` | Writes one key; `""` removes it. `opts.replace: true` uses a replace navigation instead of push. |
| `setMany(patch, opts?)` | Writes several keys in one navigation; any `""`/`undefined` value removes its key. Foreign keys are preserved. |
| `remove(key)` | Removes the key. |
| `reset()` | Removes all keys. |

Backwards compatible: calls without `opts` behave exactly as today.

## `useUrlFilter(id, options)` (`src/composables/useUrlFilter.ts`)

```ts
useUrlFilter<T extends string>(id: string, options: {
  kind: "text" | "enum" | "id";
  defaultValue?: MaybeRefOrGetter<T>;  // used when the param is absent; may depend on the viewer; omitted from URL
  allValue?: T;                // the "all" option
  allowed?: readonly T[];      // enum only
  visibleWhen?: MaybeRef<boolean>;
  debounceMs?: number;         // text only, default 300
  resetsPage?: boolean;
}): WritableComputedRef<T>
```

Guarantees:

0. All reads use `useQueryParams().get` and all writes use `set`/`setMany`. The composable never calls `useRoute()` or `useRouter()`.
1. Getter returns the validated URL value, else the current `defaultValue` (when none is given and `allValue` is set, `allValue`); identical on server and client for the same viewer state.
2. Setter: a value equal to the *current* default removes the param; any other value, including `allValue` when it is not the default, writes it. Text writes are debounced and use replace; others push.
2b. An incoming param equal to the current default is removed from the URL by a replace navigation (canonical URL). When the default changes (viewer signs in or out) the param is re-evaluated against the new default.
3. `visibleWhen === false`: getter returns `defaultValue`; setter is a no-op.
4. An invalid URL value is removed from the URL by a replace navigation after first read on the client.
5. Foreign query keys are never touched.

## `useUrlFilters(definitions, options?)` (`src/composables/useUrlFilters.ts`)

Returns `{ filters, query, activeCount, reset }`. `query` is a reactive object of non-default values suitable as API query params. `reset()` removes only owned keys in one navigation. `options.resetPage` names a param (usually `page`) to drop when any owned filter changes.

## `useStatsFilters()` (existing, re-based)

Public surface unchanged: `filters`, `setFilter`, `resetFilters`, `playerSearch`, `year`, `tournament`, `rivalId`, `playerId`, `playerStatus`, `playgroundId`. Param names unchanged. `resetFilters()` keeps its current meaning.

## Control markup contract

Every filter control MUST set its DOM `id` to the same string as its param name and keep its visible label through `t()`. Sheet pages keep `sheet-field` / `sheet-label` classes; admin pages keep Nuxt UI controls.

## URL grammar

`?<id>=<value>[&<id>=<value>]...` Values are URL-encoded text; keys appear in definition order; defaults are absent.
