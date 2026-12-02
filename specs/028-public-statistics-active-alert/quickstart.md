# Quickstart: validating spec 028

## Prerequisites
```bash
npm run docker:up && npm run dev:all   # CMS :5102, frontend https://localhost.ministrosfc.com:5103
```
Sign in as an admin only to flip the flag (you sign in yourself); use a private window as the visitor.

## 1. Default (flag on, no stored row)
- `/admin/settings` shows the sections "Jugadores" and "Feature flags" with "Hacer públicas las estadísticas" on.
- Anonymous: every statistics page (overview with summary header, players, rivals, years, tournaments, top scorers, rival detail) loads with full sub-navigation and filters; the summary curl → `200`, `Cache-Control: public, max-age=300`.
- Main nav "Estadísticas" goes to `/statistics`.

## 2. Flag off
- Admin turns the toggle off; within a few minutes anonymous `/statistics/players` redirects to `/login?redirect=…` and the summary curl → `401`, `Cache-Control: private`.
- Admin turns it on again → public again.

## 3. Rival detail
- Rival detail page (`/statistics/rivals/<id>`): public with the flag on, redirects to login with it off.

## 4. Settings resource
- Anonymous `curl http://localhost:5102/api/v1/settings` → both public settings, `Vary: Authorization`.
- Anonymous `curl -X PATCH …/settings/features.statisticsPublic -d '{"value":true}'` → `401`; non-admin token → `403`.

## 5. Notice
- `/roster`, `/statistics/players`, `/statistics/top-scorers`: small soft/info alert with a close button above the status filter, "…al menos 2 de los últimos 4 partidos", no spinner or layout jump. Check the roster with the flag off too: the notice still shows.
- Close it: it vanishes on every list at once; devtools → Application → Cookies shows `mfc-settings` = `{"activeRuleNoticeDismissed":true}`; hard reload and open another list: still hidden, no flash (view page source: the notice is absent from the SSR HTML).
- Corrupt the cookie value (e.g. `{bad`) and reload: notice shows again, no error; dismiss again rewrites a valid object.
- Block cookies in the browser: dismiss hides it for the page view, no error, reappears next visit.
- Admin sets minimum to 3 → next load shows 3 (up to 60 s of cache).
- Block `GET /api/v1/settings` in devtools → notice still shows 2 and 4 and pages render; data still follows the real flag (401 when an admin turned it off).

## 6. Documentation
- `docs/guides/FEATURE_FLAGS.md` and `docs/guides/SETTINGS_COOKIE.md` exist; `AGENTS.md`, `.claude/rules/cms-backend.md`, `.claude/rules/frontend-shared-contracts.md`, the `web-coder` skill and `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` point to them, and the overview no longer says `GET /settings` is admin only.

## 7. Accessibility and rollback
- Phone width, light and dark contrast, keyboard focus and Enter/Space on the notice close button.
- Rollback rehearsal: flag off restores restricted statistics, flag on reopens them (plan.md "Risks & Rollback").

## 8. Regression
- Anonymous `/admin/dashboard`, `/profile`, `/games/<slug>/signup` still redirect to login in both flag states.

## Automated
```bash
npm run test:all && npm run lint:all
```
