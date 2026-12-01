import pino from "pino";
import { LOG_REDACT_PATHS } from "../../src/utils/logger";

describe("logger redaction", () => {
  it("hides credentials in request and response headers", () => {
    const lines: string[] = [];
    const log = pino(
      { redact: { paths: LOG_REDACT_PATHS, censor: "[Redacted]" } },
      { write: (line: string) => lines.push(line) },
    );

    log.info(
      {
        req: {
          headers: { authorization: "Bearer secret-token", cookie: "sid=secret", host: "x" },
        },
        res: { headers: { "set-cookie": "sid=secret", etag: "e" } },
      },
      "request completed",
    );

    const out = lines.join("");
    expect(out).not.toContain("secret");
    expect(out).toContain('"host":"x"');
    expect(out).toContain('"etag":"e"');
  });
});
