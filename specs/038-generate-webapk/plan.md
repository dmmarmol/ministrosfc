# Implementation Plan: Installable App (WebAPK) and Install Banner

**Branch**: `038-generate-webapk` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/038-generate-webapk/spec.md`

## Summary

Make the Nuxt frontend installable (web app manifest, icon set, `@vite-pwa/nuxt` with our own service worker) and show a dismissible `UAlert` banner on the home page: an "Install" banner when the browser fires `beforeinstallprompt`, or a static "Add to Home Screen" hint on iOS Safari / Firefox for Android. The dismissal time lives in the existing `mfc-settings` cookie under a new `SettingsCookieKey`, with a 15-day cooldown. The service worker gives offline use after one visit while honouring spec 028 access rules: network-first navigation and data requests, public pages only (requests carrying an `Authorization` header are never stored), and a purge of cached statistics when the public-statistics flag turns off. One new dependency, `@vite-pwa/nuxt` 2.0.5, verified against Nuxt 4.4.2 (see [research.md](./research.md) D1).

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Vue 3 `<script setup>`, Nuxt 4.4.2, Node >= 23; the service worker is TypeScript (`service-worker/sw.ts`), built by `@vite-pwa/nuxt` (`buildSW`) with Workbox.

**Primary Dependencies**: existing `@nuxt/ui` 4.7.1 (`UAlert`, `UButton`), `@nuxtjs/i18n`, Pinia, `@ministrosfc/shared`; new `@vite-pwa/nuxt` 2.0.5 (pinned) with its Workbox runtime.

**Storage**: `mfc-settings` cookie (new key `installBannerDismissedAt`, epoch milliseconds); service-worker Cache Storage (`mfc-public-v1`); no database or CMS change.

**Testing**: Vitest + Vue Test Utils (utils, composable, component, plugin, SW logic imported as a module); Playwright for the offline and install-event flows; manual QA on Android Chrome and iOS Safari ([quickstart.md](./quickstart.md)). TDD: tests before code.

**Target Platform**: Android Chromium (WebAPK, native prompt), iOS Safari 16.4+ (Add to Home Screen, hint), Firefox Android (hint); desktop Chromium works too. HTTPS everywhere (Fly, and `https://localhost.ministrosfc.com:5103` in dev).

**Project Type**: Web application, frontend-only change (`packages/frontend`); `packages/shared` and `packages/cms` untouched.

**Performance Goals**: CLS contribution 0 (SC-005); banner logic adds no request and no blocking script; SW registration after page load.

**Constraints**: offline-capable; nothing private is ever stored (SC-009); API is a different origin (`apiBaseUrl`) with Bearer tokens, so the worker works on cross-origin GET responses; the SSR HTML is identical for every visitor, so it can be cached by URL; admin/profile/auth routes are never cached.

**Scale/Scope**: one banner component, one composable, one client plugin, one pure util, one service worker (rules, handlers, generated offline page), manifest + icons, 2 docs.

## Constitution Check

*GATE: passes before Phase 0 and after Phase 1.*

| Principle | Status | Note |
|-----------|--------|------|
| I Feature-Driven | Pass | One discrete user-visible feature. |
| II Spec-first | Pass | `spec.md` clarified before this plan. |
| III Plan-driven | Pass | This plan, then `/speckit.tasks`. |
| IV TDD, 80%+ | Pass | Tests listed per unit in the structure below; tasks will order tests first. |
| V Component isolation | Pass | `UiInstallBanner` is presentational; state in `usePwaInstall`; home page only mounts it. Page meta unchanged (`/` keeps `public: true`). |
| VI Data flow | Pass | No server data; no URL query params. |
| VII Shared types | Pass | Cookie contract stays in `utils/settingsCookie.ts` (frontend-only preference); no cross-package contract added. |
| VIII Changelog | To do | Root and `packages/frontend` `CHANGELOG.md` entries in tasks. |
| Project rules | Pass | `useSettingsCookies()` only; all strings via `t()`; `UAlert`; `--sheet-*` tokens; SEO default-closed unchanged (manifest and worker are not pages); flags untouched. |

No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/038-generate-webapk/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── web-app-manifest.md
│   └── service-worker.md
└── tasks.md             # created by /speckit.tasks
```

### Source Code

```text
packages/frontend/
├── service-worker/
│   ├── sw.ts                         # wires the worker events (built by the module)
│   ├── handlers.ts                   # fetch routing, caches, messages (testable: caches/fetch passed in)
│   ├── rules.ts                      # pure rules: what may be stored
│   ├── offline.ts                    # builds the self-contained offline page from es.json
│   └── messages.ts                   # message types page → worker
├── public/
│   └── icons/                        # icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
├── nuxt.config.ts                    # `@vite-pwa/nuxt` module + `pwa` options (manifest, buildSW), apple meta, SW headers (route rule)
├── server/utils/bot-protection.ts    # exempt `.webmanifest` and `/icons/` from rate limit and robots tag
├── i18n/locales/es.json              # install.*, offline.* messages
├── src/
│   ├── utils/
│   │   ├── settingsCookie.ts         # + SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT, validator
│   │   ├── pwaInstall.ts             # pure: cooldown check, install mode (native | hint | none), standalone
│   │   └── serviceWorker.ts          # postMessage helper (purgeStatistics)
│   ├── composables/
│   │   ├── usePwaInstall.ts          # state: deferred prompt, mode, visible, install(), dismiss()
│   │   └── useOnlineStatus.ts        # navigator.onLine + events, for the offline notice
│   ├── plugins/
│   │   └── pwa.client.ts             # capture beforeinstallprompt / appinstalled early (module registers the worker)
│   ├── components/ui/
│   │   ├── InstallBanner.vue         # UAlert banner and hint, fixed bottom, non-blocking
│   │   └── OfflineNotice.vue         # "viewing saved data" strip
│   ├── pages/
│   │   ├── index.vue                 # mounts <UiInstallBanner/>
│   ├── layouts/sheet.vue             # mounts <UiOfflineNotice/>
├── seo-rules.ts                      # unchanged
└── tests/ + src/**/__tests__/        # per-unit tests; tests/e2e/pwa-offline.spec.ts

docs/guides/PWA_INSTALL.md            # new guide
docs/guides/SETTINGS_COOKIE.md        # + new key row
CHANGELOG.md, packages/frontend/CHANGELOG.md
```

**Structure Decision**: frontend-only, following the existing split (pure util, composable, client plugin, UI component). The module builds `service-worker/sw.ts` to `/sw.js` (scope `/`) and emits the manifest; the pure cache rules sit in `service-worker/rules.ts` so Vitest can import them.

## Phase outputs

- Phase 0: [research.md](./research.md)
- Phase 1: [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

## Complexity Tracking

None.
