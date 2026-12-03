# Contract: UiPageLoadingBar

- A thin (3 px) blue bar, in the style of YouTube's, directly under the navigation header: right after `</header>` in the `sheet` layout and in the `admin` layout. It sits in a zero-height sticky strip, so it stays at the top of the viewport after a public page's header has scrolled away.
- Loading state: `usePageNavigationLoading()` is registered once in `app.vue` and writes the shared flag `usePageLoadingFlag()`; the bar only reads it, so it survives a switch between layouts.
- **Shows** when a navigation changes `path` and the page is not ready after 200 ms. It starts at the left edge, creeps toward about 85% (slow ease-out over 8 s) and never reaches the end by itself.
- **Completes** on `page:finish`: it jumps to 100% (200 ms), fades out (300 ms) and resets to 0 without animating. It also ends on navigation error or cancel, and after a 15 s safety timeout.
- **Never shows** for query-only or hash-only changes, or for navigations that finish within 200 ms.
- **A11y**: the `role="status"` region is always in the DOM and carries the Spanish label `loading.cargandoPagina` (visually hidden) while loading. Reduced motion: no transition, a static full-width bar while loading.
- **Style**: `--sheet-blue` (`bg-[var(--sheet-blue)]`), no hex colors; `pointer-events-none`, no layout shift.
