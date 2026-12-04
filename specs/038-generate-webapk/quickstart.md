# Quickstart: validating the installable app

Prerequisites: `npm run docker:up`, `npm run dev:all`; HTTPS dev host `https://localhost.ministrosfc.com:5103` (service workers need HTTPS). For a production-like run: `npm run build -w @ministrosfc/frontend && npm run preview -w @ministrosfc/frontend`.

## 1. Automated

```bash
cd packages/frontend
npx vitest run src/utils src/composables src/components/ui src/plugins   # unit and component tests
npx playwright test tests/e2e/pwa-offline.spec.ts                         # offline and install flows
```

Expected: all pass; coverage of the new files at or above 80%.

## 2. Installability (Chrome DevTools)

1. Open the home page, DevTools → Application → Manifest: no errors, icons 192/512/maskable listed, "Installable" shown.
2. Application → Service Workers: `/sw.js` activated and running, scope `/`, no failed `importScripts` in the console.
3. Lighthouse PWA/installability audit: no installability errors (SC-007).

## 3. Banner (Android Chrome, or DevTools device mode)

1. Fresh profile, open `/`: the install banner appears at the bottom; scroll and tap links behind it (SC-008).
2. Tap "Install": native dialog opens; accept: banner disappears and the app opens standalone, no banner inside it.
3. Repeat in a fresh profile, tap the dismiss control: banner gone, cookie `mfc-settings` holds `installBannerDismissedAt`; restart the browser: still hidden.
4. Edit the stored timestamp to 16 days ago, reload: banner shows again (SC-003). Set it to a future time: banner shows (spec FR-007).

## 4. Hint (iOS Safari, Firefox Android)

1. Open `/`: hint with "Add to Home Screen" instructions, no Install button.
2. Dismiss: same 15-day behaviour. Open the home-screen icon: standalone, no hint.
3. Desktop Safari/Firefox: no banner and no hint.

## 5. Offline and privacy

1. Visit `/`, `/schedule` and a statistics page online, switch to airplane mode, reload each: they open with the offline notice (SC-006). Open a never-visited page: the generated offline page.
2. Sign in, open a signed-in-only page and a statistics page, go offline: the signed-in-only page and its data show "En este momento no puedes ver datos porque estás sin conexión"; Application → Cache Storage contains no `mfc-private-v1` and no entry for `/admin`, `/profile` or requests with a token (SC-009).
3. In `/admin/settings` turn "Hacer públicas las estadísticas" off, reload online as a visitor, go offline: stored statistics pages show the offline page instead.
4. Deploy or rebuild with a changed page, go online: the new content appears without clearing data.

Without a phone or airplane mode, a production build can be checked by stopping the preview server after step 1 (the worker then answers every request from storage); this is how the worker was verified during implementation.

## 6. CLS

Lighthouse on `/` with the banner visible: Cumulative Layout Shift 0 (SC-005).
