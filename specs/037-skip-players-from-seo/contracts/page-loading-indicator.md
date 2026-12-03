# Contract: UiPageLoadingSpinner

- Mounted once in `app.vue`, outside the page slot, so it covers public and admin layouts.
- **Shows** when a navigation changes `path` and the page is not ready after about 200 ms.
- **Never shows** for query-only or hash-only changes, or for navigations that finish within the delay.
- **Hides** on `page:finish`, navigation error or cancel, and after a 15 s safety timeout.
- **A11y**: `role="status"`, Spanish label `loading.cargandoPagina`; no animation under `prefers-reduced-motion`.
- **Style**: sheet tokens (`--sheet-*`), no hex colors; does not shift page layout (fixed overlay).
