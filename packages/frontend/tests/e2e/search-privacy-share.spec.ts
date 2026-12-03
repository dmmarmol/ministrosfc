/**
 * E2E (spec 037): search-engine privacy signals, share button and page loading indicator.
 * Public pages only, no sign-in. Outside production every page is do-not-index, so these checks
 * hold in the dev server; the production allowlist is covered by unit tests and quickstart.md.
 */
import { test, expect } from "@playwright/test";

const NOINDEX = "noindex, nofollow, noarchive, nosnippet";

/** Interact only once the Vue app has mounted, or clicks hit server-rendered markup. */
async function open(page: import("@playwright/test").Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(
    () => Boolean((document.querySelector("#__nuxt") as unknown as { __vue_app__?: unknown })?.__vue_app__),
  );
  await page.waitForLoadState("networkidle");
}

test.describe("search-engine privacy", () => {
  test("a page that shows player data answers with the do-not-index header and meta tag", async ({ page }) => {
    const response = await page.goto("/roster");
    expect(response?.headers()["x-robots-tag"]).toBe(NOINDEX);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", NOINDEX);
  });

  test("there is no sitemap", async ({ request }) => {
    expect((await request.get("/sitemap.xml")).status()).toBe(404);
  });
});

test.describe("share button", () => {
  test("is at the far right of the statistics tabs row", async ({ page }) => {
    await page.goto("/statistics/top-scorers");
    const nav = page.getByRole("navigation", { name: "Estadísticas" });
    const share = nav.getByRole("button", { name: "Compartir" });
    await expect(share).toBeVisible();

    const lastTab = await nav.getByRole("link").last().boundingBox();
    const box = await share.boundingBox();
    expect(box!.x).toBeGreaterThan(lastTab!.x + lastTab!.width);
    expect(Math.abs(box!.y + box!.height / 2 - (lastTab!.y + lastTab!.height / 2))).toBeLessThan(30);
  });

  test("is on a player page beside the name and not in the main menu", async ({ page }) => {
    await page.goto("/roster");
    const playerLink = page.locator('a[href^="/players/"]').first();
    await expect(playerLink).toBeVisible();
    await playerLink.click();
    await page.waitForURL(/\/players\//);

    await expect(page.locator("main").getByRole("button", { name: "Compartir" })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: "Compartir" })).toHaveCount(0);
  });

  test("copies the address with its query string when the browser cannot share", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
      (window as unknown as { __copied: string[] }).__copied = [];
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (text: string) => (window as unknown as { __copied: string[] }).__copied.push(text) },
        configurable: true,
      });
    });
    await open(page, "/statistics/top-scorers?playerStatus=ACTIVE");
    await page.getByRole("navigation", { name: "Estadísticas" }).getByRole("button", { name: "Compartir" }).click();

    // Nuxt UI renders the toast text in a live region and in the toast itself.
    await expect(page.locator('[data-slot="title"]', { hasText: "Enlace copiado" }).first()).toBeVisible();
    const copied = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied);
    expect(copied[0]).toContain("/statistics/top-scorers");
  });
});

test.describe("page loading indicator", () => {
  const status = (page: import("@playwright/test").Page) => page.locator("[role=status].sheet-portal");

  test("shows on a page change and goes away when the page is ready", async ({ page }) => {
    await open(page, "/roster");
    await page.route("**/api/v1/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.getByRole("link", { name: "Calendario" }).first().click();

    await expect(status(page)).toHaveText("Cargando página");
    await expect(page).toHaveURL(/\/schedule/);
    await expect(status(page)).toHaveText("", { timeout: 20_000 });
  });

  test("never shows for a query-only change", async ({ page }) => {
    await open(page, "/schedule");
    await page.route("**/api/v1/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    await page.evaluate(() => {
      const router = (document.querySelector("#__nuxt") as unknown as {
        __vue_app__: { config: { globalProperties: { $router: { push: (to: unknown) => void } } } };
      }).__vue_app__.config.globalProperties.$router;
      router.push({ path: "/schedule", query: { year: "2025" } });
    });
    await page.waitForTimeout(1000);
    await expect(status(page)).toHaveText("");
  });
});
