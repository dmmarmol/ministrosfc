import { describe, expect, it } from "vitest";
import { PlayerType, Position } from "@ministrosfc/shared";
import { lineupRowsFromParticipants, useGameLineup } from "../useGameLineup";

const player = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  firstName: `N${id}`,
  lastName: `L${id}`,
  nickname: "",
  jerseyNumber: null,
  playerType: PlayerType.REGISTERED,
  position: Position.CB,
  ...over,
});

describe("useGameLineup", () => {
  it("adds a row with the player snapshot and zeroed stats", () => {
    const lineup = useGameLineup();
    lineup.add(player("a", { nickname: "Ale", jerseyNumber: 7 }));
    expect(lineup.rows.value).toHaveLength(1);
    expect(lineup.rows.value[0]).toMatchObject({
      playerId: "a",
      position: null,
      goalsScored: 0,
      assists: 0,
      yellowCards: 0,
      redCards: 0,
      player: { firstName: "Na", lastName: "La", nickname: "Ale", jerseyNumber: 7 },
    });
  });

  it("keeps one row when the same player is added twice", () => {
    const lineup = useGameLineup();
    lineup.add(player("a"));
    lineup.add(player("a"));
    expect(lineup.count.value).toBe(1);
  });

  it("removes a row", () => {
    const lineup = useGameLineup();
    lineup.add(player("a"));
    lineup.add(player("b"));
    lineup.remove("a");
    expect(lineup.rows.value.map((r) => r.playerId)).toEqual(["b"]);
    expect(lineup.excludedIds.value).toEqual(["b"]);
  });

  it("changes position and stats of one row only", () => {
    const lineup = useGameLineup();
    lineup.add(player("a"));
    lineup.add(player("b"));
    lineup.setPosition("a", Position.CF);
    expect(lineup.setStat("a", "goalsScored", 2)).toBe(true);
    expect(lineup.rows.value[0]).toMatchObject({ position: Position.CF, goalsScored: 2 });
    expect(lineup.rows.value[1]).toMatchObject({ position: null, goalsScored: 0 });
    expect(lineup.goalsTotal.value).toBe(2);
  });

  it("rejects negative and non-integer stat values", () => {
    const lineup = useGameLineup();
    lineup.add(player("a"));
    expect(lineup.setStat("a", "assists", -1)).toBe(false);
    expect(lineup.setStat("a", "assists", 1.5)).toBe(false);
    expect(lineup.setStat("a", "assists", Number.NaN)).toBe(false);
    expect(lineup.rows.value[0]!.assists).toBe(0);
  });

  it("replaces all rows on reset", () => {
    const lineup = useGameLineup();
    lineup.add(player("a"));
    lineup.reset([]);
    expect(lineup.count.value).toBe(0);
  });

  it("builds the request payload without display fields", () => {
    const lineup = useGameLineup();
    lineup.add(player("a"));
    lineup.setPosition("a", Position.GK);
    lineup.setStat("a", "yellowCards", 1);
    expect(lineup.toPayload()).toEqual([
      { playerId: "a", position: Position.GK, goalsScored: 0, assists: 0, yellowCards: 1, redCards: 0 },
    ]);
  });

  it("starts from saved participants and keeps their stored position", () => {
    const rows = lineupRowsFromParticipants([
      {
        id: "p1",
        playerId: "a",
        position: Position.CB,
        goalsScored: 1,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        player: { id: "a", firstName: "A", lastName: "B", nickname: "", jerseyNumber: 3, playerType: PlayerType.REGISTERED, position: Position.CB, invitedById: "" },
      },
    ] as never);
    const lineup = useGameLineup(rows);
    expect(lineup.rows.value[0]).toMatchObject({ playerId: "a", savedParticipantId: "p1", goalsScored: 1, position: Position.CB });
    expect(lineup.toPayload()[0]).toMatchObject({ playerId: "a", position: Position.CB, goalsScored: 1 });
  });
});
