/**
 * The database reset script only wipes an environment when three things agree: the target
 * environment, the typed confirmation for that environment, and the Fly app name (development
 * apps end in "-dev", production apps do not). Any mismatch is refused before it talks to Fly,
 * so a wrong variable can never point a wipe at the other environment.
 * A fake `flyctl` on PATH guarantees no real call can happen during the test.
 */
import { spawnSync } from "child_process";
import { chmodSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const script = join(
  __dirname,
  "../../../../scripts/seed-admin/reset-cms-db.sh",
);

function run(env: Record<string, string>) {
  const fakeBin = mkdtempSync(join(tmpdir(), "fake-flyctl-"));
  const fake = join(fakeBin, "flyctl");
  writeFileSync(
    fake,
    "#!/usr/bin/env bash\necho 'fake flyctl called' >&2\nexit 1\n",
  );
  chmodSync(fake, 0o755);

  const result = spawnSync("bash", [script], {
    env: { PATH: `${fakeBin}:/usr/bin:/bin`, DRY_RUN: "1", ...env },
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function expectRefused(result: { status: number | null; output: string }) {
  expect(result.status).not.toBe(0);
  expect(result.output).not.toMatch(/Resetting CMS database/);
  expect(result.output).not.toMatch(/fake flyctl called/);
}

describe("reset-cms-db.sh guard", () => {
  describe("development", () => {
    it.each(["ministrosfc-cms", "ministrosfc-cms-prod", "my-app"])(
      "refuses %s because a development reset needs a -dev app",
      (app) => {
        const result = run({
          TARGET_ENV: "development",
          RESET_CONFIRMATION: "RESET_DB",
          CMS_APP_NAME: app,
        });

        expectRefused(result);
        expect(result.output).toMatch(/-dev/);
      },
    );

    it("lets a development app through the guard", () => {
      const { output } = run({
        TARGET_ENV: "development",
        RESET_CONFIRMATION: "RESET_DB",
        CMS_APP_NAME: "ministrosfc-cms-dev",
      });

      expect(output).toMatch(
        /Resetting CMS database on Fly app: ministrosfc-cms-dev/,
      );
    });

    it("defaults to development when no target is given", () => {
      const { output } = run({
        RESET_CONFIRMATION: "RESET_DB",
        CMS_APP_NAME: "ministrosfc-cms-dev",
      });

      expect(output).toMatch(/Resetting CMS database/);
    });

    it("refuses the production confirmation", () => {
      expectRefused(
        run({
          TARGET_ENV: "development",
          RESET_CONFIRMATION: "RESET_PRODUCTION_DB",
          CMS_APP_NAME: "ministrosfc-cms-dev",
        }),
      );
    });
  });

  describe("production", () => {
    it("lets a production app through with the production confirmation", () => {
      const { output } = run({
        TARGET_ENV: "production",
        RESET_CONFIRMATION: "RESET_PRODUCTION_DB",
        CMS_APP_NAME: "ministrosfc-cms",
      });

      expect(output).toMatch(
        /Resetting CMS database on Fly app: ministrosfc-cms \(production\)/,
      );
    });

    it("refuses the development confirmation", () => {
      const result = run({
        TARGET_ENV: "production",
        RESET_CONFIRMATION: "RESET_DB",
        CMS_APP_NAME: "ministrosfc-cms",
      });

      expectRefused(result);
      expect(result.output).toMatch(/RESET_PRODUCTION_DB/);
    });

    it("refuses a -dev app, so a wrong variable cannot cross environments", () => {
      const result = run({
        TARGET_ENV: "production",
        RESET_CONFIRMATION: "RESET_PRODUCTION_DB",
        CMS_APP_NAME: "ministrosfc-cms-dev",
      });

      expectRefused(result);
      expect(result.output).toMatch(/production/);
    });
  });

  it("refuses an unknown target environment", () => {
    expectRefused(
      run({
        TARGET_ENV: "staging",
        RESET_CONFIRMATION: "RESET_DB",
        CMS_APP_NAME: "ministrosfc-cms-dev",
      }),
    );
  });

  it("refuses when the app name is missing", () => {
    expectRefused(
      run({ TARGET_ENV: "development", RESET_CONFIRMATION: "RESET_DB" }),
    );
  });

  it("still requires the typed confirmation", () => {
    const { status, output } = run({ CMS_APP_NAME: "ministrosfc-cms-dev" });

    expect(status).not.toBe(0);
    expect(output).toMatch(/RESET_CONFIRMATION/);
  });
});
