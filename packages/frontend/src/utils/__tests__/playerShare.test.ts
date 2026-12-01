import { describe, expect, it } from "vitest";
import { resolveSsrFailureStatus } from "../playerShare";

describe("resolveSsrFailureStatus", () => {
  it("is undefined when everything loaded", () => {
    expect(resolveSsrFailureStatus({ player: { id: "p1" }, errors: [] })).toBeUndefined();
  });

  it("is 404 when the API says the player does not exist", () => {
    expect(
      resolveSsrFailureStatus({ player: null, errors: [{ statusCode: 404 }] }),
    ).toBe(404);
  });

  it("is 503 for any other failure so the response is never cached", () => {
    expect(
      resolveSsrFailureStatus({ player: null, errors: [{ statusCode: 500 }] }),
    ).toBe(503);
    expect(
      resolveSsrFailureStatus({ player: { id: "p1" }, errors: [{ statusCode: 500 }] }),
    ).toBe(503);
  });
});
