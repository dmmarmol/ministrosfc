import { describe, it, expect } from "vitest";
import { appearancePosition } from "../participant-position";

describe("appearancePosition", () => {
  it("prefers the position played in the game", () => {
    expect(appearancePosition({ position: "GK", player: { position: "CF" } })).toBe("GK");
  });

  it("falls back to the player's default when the appearance has none", () => {
    expect(appearancePosition({ position: null, player: { position: "CF" } })).toBe("CF");
    expect(appearancePosition({ player: { position: "CB" } })).toBe("CB");
  });

  it("returns null when neither is known", () => {
    expect(appearancePosition({ position: null, player: null })).toBeNull();
    expect(appearancePosition({})).toBeNull();
  });
});
