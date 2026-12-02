---
paths:
  - "packages/cms/**/*.ts"
---

# CMS Backend Instructions

- Treat `packages/cms/src/routes/` as the controller layer for request validation, HTTP semantics, and response shaping.
- Keep business rules and orchestration in `packages/cms/src/services/`.
- Keep persistence logic and Prisma query composition in `packages/cms/src/models/` unless the existing slice already uses direct Prisma access for a clear reason.
- Keep auth, RBAC, validation, and other cross-cutting concerns in `packages/cms/src/middleware/`.
- Prefer explicit Zod validation for route params, query, and body shapes.
- Never return `passwordHash` or secrets in API responses.
- If a contract is shared across packages, define or update it in `packages/shared/src/types/` and import it via `@ministrosfc/shared`.
- If a type or reusable Zod schema is shared only inside CMS across route, service, and model layers, centralize it in `packages/cms/src/types/<domain>/`.
- Do not duplicate DTOs, enums, or validation schemas across backend layers.
- For route-level behavior changes, prefer adding or updating focused Jest integration tests in `packages/cms/tests/integration/` before or alongside implementation.
- Settings are one registry in `@ministrosfc/shared` (`APP_SETTING_DEFINITIONS`). A setting is admin-only unless it declares `public: true`; `GET /settings` returns the `public` ones to non-admins and must keep `Vary: Authorization`. Boolean validation and its Spanish message live in `types/settings/queries.ts`.
- Feature flags are boolean settings. Protect flag-gated read routes with `requireAuthUnlessFeature(key)` (`middleware/feature-access.ts`), read the flag with `SettingsService.isEnabled`, never from the request, and choose the cache policy with `featureCacheControl(res.locals.featureEnabled)`. Never use a flag to open or weaken a route that creates, changes or deletes data. Follow `docs/guides/FEATURE_FLAGS.md`.
- After a substantive backend edit, validate with the narrowest relevant CMS command first, typically a focused Jest run, then `npm run lint` or `npm run build` if needed.
