import {
  playerGamesQuerySchema,
  playerGamesUpdateSchema,
  parsePlayerGamesField,
} from "../../src/types/players";

const ID_A = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const ID_B = "4a2d3e5f-6b7c-4d8e-9fa0-1b2c3d4e5f60";

describe("playerGamesQuerySchema", () => {
  it.each(["25", "50", "100", "ALL", 25, 100])("accepts limit %s", (limit) => {
    expect(playerGamesQuerySchema.parse({ limit }).limit).toBe(String(limit));
  });

  it("defaults limit to 50 and sort to desc", () => {
    expect(playerGamesQuerySchema.parse({})).toEqual({ limit: "50", sort: "desc" });
    expect(playerGamesQuerySchema.parse({ limit: "", sort: "" })).toEqual({
      limit: "50",
      sort: "desc",
    });
  });

  it("accepts sort asc", () => {
    expect(playerGamesQuerySchema.parse({ sort: "asc" }).sort).toBe("asc");
  });

  it.each([{ limit: "10" }, { limit: "0" }, { limit: "-5" }, { sort: "up" }])(
    "rejects %j",
    (query) => {
      expect(playerGamesQuerySchema.safeParse(query).success).toBe(false);
    },
  );
});

describe("playerGamesUpdateSchema", () => {
  it("accepts a row with only gameId", () => {
    expect(playerGamesUpdateSchema.safeParse([{ gameId: ID_A }]).success).toBe(true);
  });

  it("accepts position null and a valid position", () => {
    const result = playerGamesUpdateSchema.parse([
      { gameId: ID_A, position: null },
      { gameId: ID_B, position: "GK", goalsScored: 0, redCards: 1 },
    ]);
    expect(result[0]!.position).toBeNull();
    expect(result[1]!.position).toBe("GK");
  });

  it.each([-1, 1.5, "2", null, 100])("rejects goalsScored %j", (goalsScored) => {
    expect(
      playerGamesUpdateSchema.safeParse([{ gameId: ID_A, goalsScored }]).success,
    ).toBe(false);
  });

  it("accepts the maximum of 99", () => {
    expect(
      playerGamesUpdateSchema.safeParse([{ gameId: ID_A, assists: 99 }]).success,
    ).toBe(true);
  });

  it("rejects a duplicate gameId", () => {
    expect(
      playerGamesUpdateSchema.safeParse([{ gameId: ID_A }, { gameId: ID_A }]).success,
    ).toBe(false);
  });

  it("rejects a non-uuid gameId and an unknown position", () => {
    expect(playerGamesUpdateSchema.safeParse([{ gameId: "nope" }]).success).toBe(false);
    expect(
      playerGamesUpdateSchema.safeParse([{ gameId: ID_A, position: "XX" }]).success,
    ).toBe(false);
  });
});

describe("parsePlayerGamesField", () => {
  it("parses a JSON string into validated rows", () => {
    const rows = parsePlayerGamesField(JSON.stringify([{ gameId: ID_A, assists: 2 }]));
    expect(rows).toEqual([{ gameId: ID_A, assists: 2 }]);
  });

  it("throws 400 VALIDATION_ERROR on invalid JSON", () => {
    expect(() => parsePlayerGamesField("{nope")).toThrow(
      expect.objectContaining({ statusCode: 400, code: "VALIDATION_ERROR" }),
    );
  });

  it("throws 400 on invalid rows", () => {
    expect(() =>
      parsePlayerGamesField(JSON.stringify([{ gameId: ID_A, goalsScored: -2 }])),
    ).toThrow(expect.objectContaining({ statusCode: 400 }));
  });
});
