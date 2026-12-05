# Unsaved changes guard

Admin edit screens ask for confirmation before the user leaves with changes that were not saved: a modal for in-app navigation (links, back button, Cancelar) and the browser's own prompt when closing or reloading the tab.

## Pieces (all in `packages/frontend/src`)

| Piece | Role |
| --- | --- |
| `composables/useDirtyTracker.ts` | `dirty` = current snapshot differs from the baseline; `rebase()` after loading server values. |
| `composables/useUnsavedChangesGuard.ts` | Holds the route leave while `isDirty` is true, drives the modal (`open`, `leave`, `stay`) and the `beforeunload` prompt. |
| `components/ui/UnsavedChangesModal.vue` | `<UiUnsavedChangesModal :guard="guard" />`, text under `unsavedChanges.*` in `es.json`. |

## Adding it to another admin screen

1. Make the form report its state. In a form component: `const { dirty, rebase } = useDirtyTracker(() => ({ ...form }))`, `watch(dirty, (v) => emit("update:dirty", v))`, and call `rebase()` each time the form is loaded from the server (not needed when the form is built once from props).
2. In the page: `const dirty = ref(false)`, `v-model:dirty="dirty"` on the form, `const guard = useUnsavedChangesGuard(dirty)` (a getter works too, e.g. `() => formDirty.value || games.dirty.value` for a page with several sources) and `<UiUnsavedChangesModal :guard="guard" />` in the template.
3. Before any navigation the page starts itself after a successful save, a delete, or a deliberate hand-off (a saved draft), call `guard.allowLeave()` first, otherwise the guard intercepts it.

Query-only changes on the same page (filters, paging) are not "leaving" and are never intercepted. Used by `admin/players/[id]/edit`, `admin/games/[id]` and `admin/games/create`; `admin/players/create` and the other admin forms can adopt it with the three steps above.
