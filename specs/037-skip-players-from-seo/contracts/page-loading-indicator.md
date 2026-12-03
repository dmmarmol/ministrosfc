# Contract: UiPageLoadingSpinner

- Mounted once in `app.vue`, outside the page slot, so it covers public and admin layouts.
- **Shows** when a navigation changes `path` and the page is not ready after about 200 ms.
- **Never shows** for query-only or hash-only changes, or for navigations that finish within the delay.
- **Hides** on `page:finish`, navigation error or cancel, and after a 15 s safety timeout.
- **A11y**: the `role="status"` region is always in the DOM; the visible Spanish label `loading.cargandoPagina` appears with the spinner, so progress never relies on animation alone. The reused `UiSpinner` slows down under `prefers-reduced-motion`.
- **Style**: reuses `UiSpinner`; the container carries `sheet-portal` so the `--sheet-*` tokens resolve outside the layouts; no hex colors; fixed overlay, no layout shift.
