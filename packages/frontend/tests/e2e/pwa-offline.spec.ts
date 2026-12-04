import { test, expect } from "@playwright/test";

/**
 * Offline support of the installable app (spec 038). Service workers are off in `nuxt dev`, so
 * this runs against a production build served by `nuxt preview` / `node .output/server/index.mjs`:
 *
 *   E2E_PWA_BASE_URL=http://localhost:5111 npm run test:e2e:pwa
 *
 * Without E2E_PWA_BASE_URL the tests are skipped (the default `test:e2e` run uses the dev server).
 */
const BASE_URL = process.env.E2E_PWA_BASE_URL;
const NO_DATA = "En este momento no puedes ver datos porque estás sin conexión";

test.describe("offline support", () => {
  test.skip(!BASE_URL, "Set E2E_PWA_BASE_URL to a production preview");
  test.skip(({ browserName }) => browserName !== "chromium", "Chromium only");
  test.use({ baseURL: BASE_URL });

  test("public pages visited before open offline; everything else shows the message", async ({
    page,
    context,
  }) => {
    await page.goto("/schedule");
    await page.evaluate(() => navigator.serviceWorker.ready);
    // The worker controls the page from the next load on.
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.waitForFunction(async () => {
      const cache = await caches.open("mfc-public-v1");
      return (await cache.keys()).some((request) => new URL(request.url).pathname === "/schedule");
    });

    await context.setOffline(true);

    await page.goto("/schedule");
    await expect(page.getByText("Sin conexión: los datos que ves pueden no estar actualizados.")).toBeVisible();

    // Never visited: the offline message instead of a browser error page.
    await page.goto("/roster");
    await expect(page.getByText(NO_DATA)).toBeVisible();

    // Needs sign-in: never stored, so the same message.
    await page.goto("/admin");
    await expect(page.getByText(NO_DATA)).toBeVisible();
  });

  test("never stores anything private", async ({ page }) => {
    await page.goto("/schedule");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

    const stored = await page.evaluate(async () => {
      const names = await caches.keys();
      const urls: string[] = [];
      for (const name of names) {
        for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname);
      }
      return { names, urls };
    });

    expect(stored.names).not.toContain("mfc-private-v1");
    for (const path of stored.urls) {
      expect(path).not.toMatch(/^\/(admin|profile|login|register|auth|logout)(\/|$)/);
      expect(path).not.toMatch(/^\/api\/v1\/(auth|users|admin|settings)(\/|$)/);
    }
  });

  test("serves a valid manifest and an active worker", async ({ page, request }) => {
    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest).toMatchObject({
      name: "Ministros FC",
      display: "standalone",
      start_url: "/",
      lang: "es-AR",
    });
    expect(manifest.icons.map((icon: { purpose: string }) => icon.purpose)).toContain("maskable");

    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    const scope = await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistration())?.scope,
    );
    expect(scope).toBe(`${BASE_URL}/`);
  });
});
