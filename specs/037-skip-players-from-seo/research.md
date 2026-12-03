# Research: spec 037

## R1. How to mark every page non-indexable, reliably, in the first response
- **Decision**: Nitro server middleware sets `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` on every non-asset request unless the path is allowlisted; `app.vue` adds the same `<meta name="robots">` through `useHead`/`useSeoMeta`.
- **Rationale**: The existing `server/middleware/bot-protection.ts` already sets `X-Robots-Tag` outside production, so the mechanism is proven here. Middleware runs on every request, including Nitro SWR cache hits, so cached public pages keep the header. Header is in the first response (FR-003) and works for crawlers that do not run JavaScript.
- **Alternatives**: per-page `useSeoMeta({ robots })` only (easy to forget on new pages, violates FR-004); `robots.txt` Disallow only (stops crawling, not indexing: a blocked URL can still be listed from external links, and the crawler never sees a noindex); a Nuxt SEO module (new dependency for a one-line rule).

## R2. Allowlist vs denylist
- **Decision**: allowlist in `packages/frontend/seo-rules.ts`, exact paths `/schedule` and `/tournaments`.
- **Rationale**: Page audit: `/` renders top scorers, `/roster`, `/players/**`, `/statistics/**`, `/games/**`, `/tournaments/{id}` render player names; `/schedule` and `/tournaments` do not. Default-closed satisfies FR-004 and User Story 2.
- **Alternatives**: denylist of player routes (new routes leak by default).

## R3. robots.txt interaction
- **Decision**: keep disallowing only the private paths (`/admin`, `/profile`, `/login`, `/register`, `/auth`, `/games/*/signup`); add a unit test that protected public paths are never disallowed.
- **Rationale**: FR-006. Private paths show no names to a crawler (anonymous requests redirect), and the header still applies to them if reached.
- **Alternatives**: `Disallow: /` (would hide the noindex from crawlers and block legitimate indexing of allowlisted pages).

## R4. Sitemap
- **Decision**: none exists and none is added (FR-007). A test asserts `/sitemap.xml` is not served.

## R5. Link previews vs noindex
- **Decision**: keep the existing Open Graph / Twitter metadata and the canonical link on `players/[id]`.
- **Rationale**: `noindex` does not affect chat-app link previews, and sharing is user-initiated (spec assumption). Canonical plus noindex is not an error; the canonical link is kept only for preview/URL normalization.

## R6. Native share
- **Decision**: `navigator.share({ title, url })` when present (`canShare` check when available); `AbortError` is ignored (FR-019); otherwise `navigator.clipboard.writeText(url)` with a success toast; if that rejects, an error toast. Toasts through `@nuxt/ui` `useToast` as the admin screens already do.
- **Rationale**: matches FR-015, FR-018, FR-019 without a dependency. Title is passed in by the caller: the player's full name on the player page, `document.title` read at click time on statistics pages (the page `useHead` titles are already set).
- **Alternatives**: text field with the URL (extra UI); third-party share libs (dependency).

## R7. Icon
- **Decision**: `mdi:share-variant` through `UIcon` / `UButton icon`, as other components use the `mdi:` Iconify names (`ColorModeToggle`, `AdminProfileMenu`).
- **Rationale**: FR-017 asks for the Material Design share icon. No icon package change: the project already resolves `mdi:` icons the same way.

## R8. Where the button goes
- **Decision**: statistics: inside `StatisticsSubNav`'s inner container, `ml-auto` after the tab list, so one component serves all 7 statistics pages and wraps with the row. Player page: beside the title in the right column. Main menu, admin sidebar and home links excluded (spec list).
- **Rationale**: FR-016 asks for the far right of the same container as the tabs. The nav `<ul>` is `flex flex-wrap`; the container gets the button as a sibling with `ml-auto` and `shrink-0` so it stays visible when tabs wrap.
- **Visibility**: hidden when `usePublicSettings().statisticsPublic` is off (FR-021), because the statistics routes then need sign-in.

## R9. Loading bar trigger
- **Decision**: `usePageNavigationLoading` registers `router.beforeEach` (start a 200 ms timer only when `to.path !== from.path`), ends on the Nuxt `page:finish` hook, `router.onError`, and an `afterEach` that receives a failure; a 15 s safety timeout always clears it.
- **Rationale**: Nuxt's own `NuxtLoadingIndicator` is a progress bar and is not specified to ignore query-only changes; a path check is explicit and testable (FR-010). `page:finish` fires after the page's async data resolved, which is when the visitor stops waiting.
- **Alternatives**: `NuxtLoadingIndicator` (bar, not a spinner); `useLoadingIndicator` (same query-change uncertainty).

## R10. Accessibility
- **Decision**: the loading bar has a `role="status"` region with a Spanish visually hidden label; animation is dropped under `prefers-reduced-motion` (static icon plus the label); the share button has an `aria-label`, is a native button (keyboard focusable) and uses the sheet focus style.
