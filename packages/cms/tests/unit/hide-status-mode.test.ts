import type { Request, Response } from "express";
import { hideStatusMode } from "../../src/middleware/hide-status-mode";

function run(role: string | undefined, body: unknown) {
  const req = { headers: {}, user: role ? { userId: "u", role } : undefined } as unknown as Request;
  const sent: unknown[] = [];
  const vary = jest.fn();
  const res = { vary, json: (b: unknown) => (sent.push(b), res) } as unknown as Response;
  hideStatusMode(req, res, () => undefined);
  res.json(body);
  lastVary = vary;
  return sent[0];
}
let lastVary: jest.Mock;

const player = { id: "p1", status: "ACTIVE", statusMode: "AUTO" };

describe("hideStatusMode", () => {
  it.each([[undefined], ["PLAYER"], ["DT"]])("removes statusMode for %s, at any depth", (role) => {
    const out = run(role, {
      data: [player, { nested: { player } }],
      single: player,
    });
    expect(JSON.stringify(out)).not.toContain("statusMode");
    expect(JSON.stringify(out)).toContain('"status":"ACTIVE"');
  });

  it.each([["EDITOR"], ["ADMIN"]])("keeps statusMode for %s", (role) => {
    expect(run(role, { data: player })).toEqual({ data: player });
  });

  it("varies every response on Authorization so caches never mix roles", () => {
    run(undefined, { data: player });
    expect(lastVary).toHaveBeenCalledWith("Authorization");
  });

  it("leaves non-object bodies alone", () => {
    expect(run(undefined, null)).toBeNull();
    expect(run(undefined, "ok")).toBe("ok");
  });

  it("does not mutate the original object", () => {
    const original = { data: { ...player } };
    run(undefined, original);
    expect(original.data.statusMode).toBe("AUTO");
  });

  it("keeps dates intact", () => {
    const date = new Date("2026-01-01T00:00:00.000Z");
    const out = run(undefined, { data: { ...player, createdAt: date } }) as any;
    expect(out.data.createdAt).toBeInstanceOf(Date);
  });
});
