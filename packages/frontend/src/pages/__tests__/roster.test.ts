import { describe, expect, it } from "vitest";
import {
  OPTION_FILTER_ALL,
  PlayerStatus,
  PlayerType,
} from "@ministrosfc/shared";
import {
  filterRegisteredPlayers,
  resolveRosterStatus,
  rosterPosition,
  rosterLineOf,
} from "~/utils/roster";
import type { PlayerPublic } from "@ministrosfc/shared";

function player(
  id: string,
  status: PlayerStatus,
  playerType = PlayerType.REGISTERED,
): PlayerPublic {
  return {
    id,
    firstName: id,
    lastName: "Player",
    nickname: null,
    position: null,
    jerseyNumber: null,
    photoUrl: null,
    status,
    playerType,
  };
}

describe("public roster filtering", () => {
  const players = [
    player("active-match", PlayerStatus.ACTIVE),
    player("inactive-match", PlayerStatus.INACTIVE),
    player("guest-match", PlayerStatus.ACTIVE, PlayerType.GUEST),
  ];

  it("searches registered players across statuses and excludes guests", () => {
    expect(
      filterRegisteredPlayers(players, "match", "", OPTION_FILTER_ALL),
    ).toEqual([players[0], players[1]]);
  });

  it("retains a selected status when no search is active", () => {
    expect(
      filterRegisteredPlayers(players, "", "", PlayerStatus.INACTIVE),
    ).toEqual([players[1]]);
  });

  it("switches to Todos during search and retains it after clearing search", () => {
    const searching = resolveRosterStatus("match", PlayerStatus.INACTIVE);

    expect(searching).toBe(OPTION_FILTER_ALL);
    expect(resolveRosterStatus("", searching)).toBe(OPTION_FILTER_ALL);
  });
});

describe("roster uses the current position (spec 026)", () => {
  const withPositions = (
    id: string,
    position: string | null,
    currentPosition?: string | null,
  ) =>
    ({
      ...player(id, PlayerStatus.ACTIVE),
      position,
      currentPosition,
    }) as unknown as PlayerPublic;

  it("rosterPosition prefers the current position over the default", () => {
    expect(rosterPosition(withPositions("a", "GK", "CF"))).toBe("CF");
    expect(rosterPosition(withPositions("b", "GK", null))).toBe("GK");
    expect(rosterPosition(withPositions("c", "GK"))).toBe("GK");
    expect(rosterPosition(withPositions("d", null, null))).toBeNull();
  });

  it("filters by the current position, not the default", () => {
    const keeperNowForward = withPositions("a", "GK", "CF");
    const stillKeeper = withPositions("b", "GK", "GK");
    expect(
      filterRegisteredPlayers([keeperNowForward, stillKeeper], "", "CF", OPTION_FILTER_ALL),
    ).toEqual([keeperNowForward]);
    expect(
      filterRegisteredPlayers([keeperNowForward, stillKeeper], "", "GK", OPTION_FILTER_ALL),
    ).toEqual([stillKeeper]);
  });

  it("groups wing-backs as midfielders and full-backs as defenders", () => {
    expect(rosterLineOf(withPositions("a", null, "RWB"))).toBe("MIDFIELDER");
    expect(rosterLineOf(withPositions("b", null, "LWB"))).toBe("MIDFIELDER");
    expect(rosterLineOf(withPositions("c", null, "RB"))).toBe("DEFENDER");
    expect(rosterLineOf(withPositions("d", null, "LB"))).toBe("DEFENDER");
    expect(rosterLineOf(withPositions("e", null, "GK"))).toBe("GOALKEEPER");
    expect(rosterLineOf(withPositions("f", null, "SS"))).toBe("FORWARD");
    expect(rosterLineOf(withPositions("g", null, null))).toBeNull();
  });
});
