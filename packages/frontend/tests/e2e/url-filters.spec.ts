/**
 * E2E: URL-synced filters (spec 024)
 *
 * Read-only against the dev database. The admin flow fakes a signed-in editor
 * in localStorage, so it never signs in and never writes data. The admin list
 * itself is server-rendered without credentials, so only controls and the URL
 * are asserted there.
 */
import { test, expect, type Page } from "@playwright/test";

const ADMIN_USER = {
  id: "e2e-user",
  firstName: "E2E",
  lastName: "Editor",
  email: "e2e@example.test",
  role: "ADMIN",
  playerId: null,
  onboardingCompletedAt: "2026-01-01T00:00:00.000Z",
};

/** Typing or selecting before Vue hydrates is lost; wait for the app to be interactive. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(
    () => (window as unknown as { useNuxtApp?: () => { isHydrating: boolean } }).useNuxtApp?.().isHydrating === false,
  );
}

async function fakeSignIn(page: Page) {
  await page.addInitScript((user) => {
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("accessToken", "e2e-access");
    localStorage.setItem("refreshToken", "e2e-refresh");
  }, ADMIN_USER);
}

test.describe("Public roster filters in the URL", () => {
  test("a filtered link renders controls and results on first paint (server HTML)", async ({
    request,
  }) => {
    const res = await request.get("/roster?search=zzzz-no-match&positionFilter=CF&statusFilter=INACTIVE");
    const html = await res.text();
    expect(html).toMatch(/id="search"[^>]*value="zzzz-no-match"|value="zzzz-no-match"[^>]*id="search"/);
    expect(html).toContain("No se encontraron jugadores");
  });

  test("opens with the status control visible and Activos selected when signed out", async ({
    page,
  }) => {
    await open(page, "/roster");
    await expect(page.locator("select#statusFilter")).toBeVisible();
    await expect(page.locator("select#statusFilter")).toHaveValue("ACTIVE");
    await expect(page).toHaveURL(/\/roster$/);
  });

  test("choosing Todos and Inactivos writes the status to the URL", async ({ page }) => {
    await open(page, "/roster");
    await page.locator("select#statusFilter").selectOption("ALL");
    await expect(page).toHaveURL(/statusFilter=ALL/);
    await page.locator("select#statusFilter").selectOption("INACTIVE");
    await expect(page).toHaveURL(/statusFilter=INACTIVE/);
    await page.locator("select#statusFilter").selectOption("ACTIVE");
    await expect(page).not.toHaveURL(/statusFilter/);
  });

  test("typing a long search adds at most one history entry", async ({ page }) => {
    await open(page, "/roster");
    const before = await page.evaluate(() => history.length);
    await page.locator("input#search").pressSequentially("abcdefghij", { delay: 30 });
    await expect(page).toHaveURL(/search=abcdefghij/);
    const after = await page.evaluate(() => history.length);
    expect(after - before).toBeLessThanOrEqual(1);
  });

  test("an invalid position is cleaned from the URL", async ({ page }) => {
    await open(page, "/roster?positionFilter=banana");
    await expect(page.locator("select#positionFilter")).toHaveValue("");
    await expect(page).not.toHaveURL(/positionFilter/);
  });

  test("the Plantilla entry point opens the plain roster", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("navigation", { name: "Principal" })
      .getByRole("link", { name: /plantilla/i })
      .click();
    await expect(page).toHaveURL(/\/roster$/);
  });

  test("schedule view and tournaments format round-trip through the URL", async ({ page }) => {
    await page.goto("/schedule?view=past");
    await expect(page.locator("#sec-past")).toBeVisible();
    await expect(page.locator("#sec-upcoming")).toHaveCount(0);
    await page.goto("/tournaments?formatFilter=banana");
    await expect(page).not.toHaveURL(/formatFilter/);
  });
});

test.describe("Admin filters in the URL", () => {
  test("a signed-out visitor is sent to login with the full filtered URL", async ({ page }) => {
    await page.goto("/admin/players?statusFilter=INACTIVE&search=ana");
    await expect(page).toHaveURL(/\/login\?redirect=/);
    const redirect = new URL(page.url()).searchParams.get("redirect");
    expect(redirect).toBe("/admin/players?statusFilter=INACTIVE&search=ana");
  });

  test("admin players controls are populated from the URL and written back", async ({ page }) => {
    await fakeSignIn(page);
    await open(page, "/admin/players?statusFilter=INACTIVE&search=ana");
    await expect(page).toHaveURL(/\/admin\/players/);
    await expect(page.locator("#search")).toHaveValue("ana");
    await expect(page.locator("#statusFilter")).toHaveCount(1);
    await expect(page.locator("#posFilter")).toHaveCount(1);
    await page.locator("#search").fill("bob");
    await expect(page).toHaveURL(/search=bob/);
    await expect(page).toHaveURL(/statusFilter=INACTIVE/);
  });

  test("admin tournaments column sort round-trips through the URL", async ({ page }) => {
    await fakeSignIn(page);
    await open(page, "/admin/tournaments");
    await expect(page).not.toHaveURL(/sort=/);
    await page.getByRole("button", { name: "Nombre" }).click();
    await expect(page).toHaveURL(/sort=name/);
    await page.reload();
    await expect(page).toHaveURL(/sort=name/);
  });
});
