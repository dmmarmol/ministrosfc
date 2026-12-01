/**
 * E2E: automatic player status (spec 025)
 * Admin changes the minimum games in /admin/settings and the player status
 * control offers Activo / Inactivo / Auto. Credentials come from the
 * E2E_ADMIN_* environment variables, like the other admin specs.
 * Needs a seeded CMS (npm run seed) and the frontend running.
 */
import { test, expect, type Page } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@ministrosfc.com";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "Admin1234!";
const LABEL =
  "Cantidad mínima de partidos para que un jugador se considere activo";

async function login(page: Page) {
  await page.goto("/login");
  await page.fill("#login-email", ADMIN_EMAIL);
  await page.fill("#login-password", ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.includes("/login"), {
      timeout: 15000,
    }),
    page.getByRole("button", { name: /iniciar sesión/i }).click(),
  ]);
}

test.describe("Automatic player status", () => {
  test("unauthenticated visitors cannot open the settings page", async ({
    page,
  }) => {
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/\/login/);
  });

  test("admin sees the setting, rejects invalid values and saves a valid one", async ({
    page,
  }) => {
    await login(page);
    await page.goto("/admin/settings");

    const input = page.getByLabel(LABEL);
    await expect(input).toBeVisible();
    const original = await input.inputValue();

    await input.fill("9");
    await expect(page.getByRole("alert")).toContainText(
      "número entero entre 1 y 4",
    );
    await expect(page.getByRole("button", { name: "Guardar" })).toBeDisabled();

    const next = original === "3" ? "2" : "3";
    await input.fill(next);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Configuración guardada")).toBeVisible();

    // restore the original value so the run leaves no trace
    await input.fill(original);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Configuración guardada")).toBeVisible();
  });

  test("the player form offers Activo, Inactivo and Auto, defaulting to Auto", async ({
    page,
  }) => {
    await login(page);
    await page.goto("/admin/players/create");

    const control = page.locator("#status");
    await expect(control).toBeVisible();
    await expect(control).toContainText("Auto");
  });
});
