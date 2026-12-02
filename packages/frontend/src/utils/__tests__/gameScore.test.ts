import { describe, expect, it } from "vitest";
import { GameStatus } from "@ministrosfc/shared";
import { gameScoreText } from "../gameScore";

describe("gameScoreText", () => {
  it("shows both goals of a completed game", () => {
    expect(gameScoreText({ status: GameStatus.COMPLETED, homeTeamScore: 3, awayTeamScore: 1 })).toBe("3 – 1");
    expect(gameScoreText({ status: GameStatus.COMPLETED, homeTeamScore: 0, awayTeamScore: 0 })).toBe("0 – 0");
  });

  it("shows a dash for a side with no score", () => {
    expect(gameScoreText({ status: GameStatus.COMPLETED, homeTeamScore: 2, awayTeamScore: null })).toBe("2 – –");
    expect(gameScoreText({ status: GameStatus.COMPLETED, homeTeamScore: null, awayTeamScore: undefined })).toBe("– – –");
  });

  it("shows a recorded score on a game that is not completed yet", () => {
    expect(gameScoreText({ status: GameStatus.SCHEDULED, homeTeamScore: 1, awayTeamScore: null })).toBe("1 – –");
  });

  it("returns null when the game is not completed and has no score", () => {
    expect(gameScoreText({ status: GameStatus.SCHEDULED, homeTeamScore: null, awayTeamScore: null })).toBeNull();
    expect(gameScoreText({ status: GameStatus.CANCELLED })).toBeNull();
  });
});
