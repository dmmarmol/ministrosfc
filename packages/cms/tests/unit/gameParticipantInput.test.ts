import {
  gameParticipantInputSchema,
  gameParticipantsInputSchema,
} from "../../src/types/games";

const uuid = "3f1c7a52-8f1e-4b8e-9d3a-0a1b2c3d4e5f";

describe("gameParticipantInputSchema", () => {
  it("accepts a valid item and defaults the stats to 0", () => {
    const parsed = gameParticipantInputSchema.parse({ playerId: uuid, position: "CB" });
    expect(parsed).toMatchObject({
      playerId: uuid,
      position: "CB",
      goalsScored: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
    });
  });

  it("accepts position null and an omitted position", () => {
    expect(gameParticipantInputSchema.parse({ playerId: uuid, position: null }).position).toBeNull();
    expect(gameParticipantInputSchema.parse({ playerId: uuid }).position).toBeUndefined();
  });

  it("rejects a non-uuid playerId and an unknown position", () => {
    expect(gameParticipantInputSchema.safeParse({ playerId: "nope" }).success).toBe(false);
    expect(gameParticipantInputSchema.safeParse({ playerId: uuid, position: "XX" }).success).toBe(false);
  });

  it.each(["goalsScored", "assists", "yellowCards", "redCards"])(
    "rejects a negative or non-integer %s",
    (key) => {
      expect(gameParticipantInputSchema.safeParse({ playerId: uuid, [key]: -1 }).success).toBe(false);
      expect(gameParticipantInputSchema.safeParse({ playerId: uuid, [key]: 1.5 }).success).toBe(false);
      expect(gameParticipantInputSchema.safeParse({ playerId: uuid, [key]: 2 }).success).toBe(true);
    },
  );

  it("validates an array of items", () => {
    expect(gameParticipantsInputSchema.safeParse([{ playerId: uuid }]).success).toBe(true);
    expect(gameParticipantsInputSchema.safeParse([{ playerId: "x" }]).success).toBe(false);
  });
});
