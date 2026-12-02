import { beforeEach, describe, expect, it } from "vitest";
import {
  attachCreatedTeamToGameDraft,
  consumeGameCreationDraft,
  saveGameCreationDraft,
} from "~/utils/gameCreationDraft";

describe("game draft return from team creation", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("restores game fields, the staged lineup rows and the goals, and consumes the draft once", () => {
    const row = {
      playerId: "player-1",
      position: "CB",
      goalsScored: 1,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      player: { id: "player-1", firstName: "Ana", lastName: "G", nickname: null, jerseyNumber: 4, playerType: "REGISTERED" },
    };
    saveGameCreationDraft({
      opponentTeamId: "old-team",
      date: "2026-11-15",
      time: "16:00",
      playgroundId: "pitch-1",
      maxPlayers: 18,
      competitionType: "FRIENDLY",
      tournamentId: "tournament-1",
      participants: [row] as never,
      homeTeamScore: 2,
      awayTeamScore: 1,
      returnUrl: "/admin/tournaments",
    });
    attachCreatedTeamToGameDraft("new-team");

    expect(consumeGameCreationDraft()).toEqual({
      opponentTeamId: "old-team",
      date: "2026-11-15",
      time: "16:00",
      playgroundId: "pitch-1",
      maxPlayers: 18,
      competitionType: "FRIENDLY",
      tournamentId: "tournament-1",
      participantIds: ["player-1"],
      participants: [row],
      homeTeamScore: 2,
      awayTeamScore: 1,
      newOpponentTeamId: "new-team",
      returnUrl: "/admin/tournaments",
    });
    expect(consumeGameCreationDraft()).toBeNull();
  });

  it("still reads a draft saved before the lineup was staged (participant ids only)", () => {
    sessionStorage.setItem(
      "admin-game-creation-draft",
      JSON.stringify({
        opponentTeamId: "t",
        date: "2026-11-15",
        time: "",
        playgroundId: null,
        maxPlayers: null,
        competitionType: "FRIENDLY",
        tournamentId: "",
        participantIds: ["player-1"],
      }),
    );
    const draft = consumeGameCreationDraft();
    expect(draft?.participantIds).toEqual(["player-1"]);
    expect(draft?.participants).toBeUndefined();
  });

  it("ignores and clears malformed session drafts", () => {
    sessionStorage.setItem("admin-game-creation-draft", "{");

    expect(consumeGameCreationDraft()).toBeNull();
    expect(
      sessionStorage.getItem("admin-game-creation-draft"),
    ).toBeNull();
  });

});
