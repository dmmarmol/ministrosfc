/**
 * E2E (spec 026): positions played per game, grouped counts on the player
 * page and the goalkeeper record.
 *
 * Setup and cleanup go through the CMS API with the E2E admin account
 * (E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD, same as the other specs). Every record
 * is named "QA Temp ..." and removed in afterAll. The UI is only read.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";

const CMS = process.env.E2E_CMS_URL ?? "http://localhost:5102/api/v1";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@ministrosfc.com";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "Admin1234!";
const STAMP = Date.now();

test.describe.configure({ mode: "serial" });

test.describe("Positions played (spec 026)", () => {
  let api: APIRequestContext;
  let headers: Record<string, string>;
  let playerId = "";
  let opponentId = "";
  const gameIds: string[] = [];
  const participantIds: string[] = [];

  async function post(path: string, data: unknown) {
    const res = await api.post(`${CMS}${path}`, { headers, data });
    expect(res.ok(), `${path} -> ${res.status()}`).toBeTruthy();
    return (await res.json()).data;
  }
  async function patch(path: string, data: unknown) {
    const res = await api.patch(`${CMS}${path}`, { headers, data });
    expect(res.ok(), `${path} -> ${res.status()}`).toBeTruthy();
    return (await res.json()).data;
  }

  /** A completed game with a score and the player in the given position. */
  async function playedGame(daysAgo: number, position: string, score: [number, number]) {
    const date = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
    const game = await post("/games", {
      date,
      opponentTeamId: opponentId,
      competitionType: "FRIENDLY",
    });
    gameIds.push(game.id);
    const withParticipant = await post(`/games/${game.id}/participants/${playerId}`, { position });
    participantIds.push(
      withParticipant.participants.find((p: any) => p.playerId === playerId).id,
    );
    await patch(`/games/${game.id}`, {
      status: "COMPLETED",
      homeTeamScore: score[0],
      awayTeamScore: score[1],
    });
    return game.id as string;
  }

  test.beforeAll(async ({ playwright }) => {
    api = await playwright.request.newContext({ ignoreHTTPSErrors: true });
    const login = await api.post(`${CMS}/auth/login`, {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(login.ok()).toBeTruthy();
    headers = { Authorization: `Bearer ${(await login.json()).data.accessToken}` };

    opponentId = (await post("/opponent-teams", { name: `QA Temp Rival ${STAMP}` })).id;
    playerId = (
      await post("/players", {
        firstName: `QA Temp ${STAMP}`,
        lastName: "Arquero",
        position: "CF",
      })
    ).id;

    await playedGame(30, "GK", [3, 0]); // clean sheet
    await playedGame(20, "GK", [1, 2]);
    await playedGame(10, "CB", [2, 2]);
    await playedGame(5, "CF", [1, 0]); // latest: forward
  });

  test.afterAll(async () => {
    for (const id of gameIds) await api.delete(`${CMS}/games/${id}`, { headers }).catch(() => {});
    if (playerId) await api.delete(`${CMS}/players/${playerId}`, { headers }).catch(() => {});
    if (opponentId) await api.delete(`${CMS}/opponent-teams/${opponentId}`, { headers }).catch(() => {});
    await api.dispose();
  });

  test("the player page lists the groups played, expandable to each position", async ({ page }) => {
    await page.goto(`/players/${playerId}`);
    const goalkeeper = page.getByRole("button", { name: /Arquero/ });
    const defender = page.getByRole("button", { name: /Defensor/ });
    const forward = page.getByRole("button", { name: /Delantero/ });

    await expect(goalkeeper).toContainText("2");
    await expect(defender).toContainText("1");
    await expect(forward).toContainText("1");

    await expect(defender).toHaveAttribute("aria-expanded", "false");
    await defender.click();
    await expect(defender).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("region", { name: /Detalle de Defensor/ })).toContainText("CB");
  });

  test("the roster shows the latest position and filters by it", async ({ page }) => {
    await page.goto(`/roster?search=QA%20Temp%20${STAMP}&positionFilter=CF`);
    await expect(page.getByText(`QA Temp ${STAMP}`).first()).toBeVisible();
    await page.goto(`/roster?search=QA%20Temp%20${STAMP}&positionFilter=GK`);
    await expect(page.getByText(`QA Temp ${STAMP}`)).toHaveCount(0);
  });

  test("a forward who kept goal sees the goalkeeper record", async ({ page }) => {
    await page.goto(`/players/${playerId}`);
    const section = page.getByRole("region", { name: /Como arquero/ }).or(
      page.locator("section", { hasText: "Como arquero" }),
    );
    await expect(section).toContainText("Vallas invictas");
    await expect(section.getByText("Goles recibidos")).toBeVisible();
    // 2 goalkeeper games, 2 goals conceded (0 + 2), 1 clean sheet
    await expect(section).toContainText("2");
  });

  test("changing a position after the game was played updates the counts", async ({ page }) => {
    await patch(`/games/${gameIds[2]}/participants/${participantIds[2]}/position`, {
      position: "GK",
    });
    await page.goto(`/players/${playerId}`);
    await expect(page.getByRole("button", { name: /Arquero/ })).toContainText("3");
    await expect(page.getByRole("button", { name: /Defensor/ })).toHaveCount(0);
  });
});
