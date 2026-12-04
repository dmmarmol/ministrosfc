import { defineConfig, devices } from "@playwright/test";

/**
 * Runs only the installable-app offline tests (spec 038) against a production preview, which the
 * caller starts (no dev server here, service workers are off in `nuxt dev`).
 *
 *   E2E_PWA_BASE_URL=http://localhost:5111 npm run test:e2e:pwa
 */
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "pwa-offline.spec.ts",
  reporter: "list",
  use: { ignoreHTTPSErrors: true },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
