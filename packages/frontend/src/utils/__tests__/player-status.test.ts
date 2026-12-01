import { describe, expect, it } from "vitest";
import {
  PLAYER_STATUS_SELECTION_AUTO,
  PlayerStatus,
  PlayerStatusMode,
} from "@ministrosfc/shared";
import { fromStatusSelection, toStatusSelection } from "../player-status";

describe("toStatusSelection", () => {
  it("maps a pinned ACTIVE player to the Activo option", () => {
    expect(
      toStatusSelection({
        status: PlayerStatus.ACTIVE,
        statusMode: PlayerStatusMode.MANUAL,
      }),
    ).toBe(PlayerStatus.ACTIVE);
  });

  it("maps a pinned INACTIVE player to the Inactivo option", () => {
    expect(
      toStatusSelection({
        status: PlayerStatus.INACTIVE,
        statusMode: PlayerStatusMode.MANUAL,
      }),
    ).toBe(PlayerStatus.INACTIVE);
  });

  it("maps an automatic player to Auto whatever its resulting status", () => {
    expect(
      toStatusSelection({
        status: PlayerStatus.INACTIVE,
        statusMode: PlayerStatusMode.AUTO,
      }),
    ).toBe(PLAYER_STATUS_SELECTION_AUTO);
  });

  it("falls back to the status when the mode is missing", () => {
    expect(toStatusSelection({ status: PlayerStatus.INACTIVE })).toBe(
      PlayerStatus.INACTIVE,
    );
  });

  it("defaults to Auto when neither status nor mode is known", () => {
    expect(toStatusSelection({})).toBe(PLAYER_STATUS_SELECTION_AUTO);
  });
});

describe("fromStatusSelection", () => {
  it("builds a MANUAL payload with the status for Activo and Inactivo", () => {
    expect(fromStatusSelection(PlayerStatus.ACTIVE)).toEqual({
      statusMode: PlayerStatusMode.MANUAL,
      status: PlayerStatus.ACTIVE,
    });
    expect(fromStatusSelection(PlayerStatus.INACTIVE)).toEqual({
      statusMode: PlayerStatusMode.MANUAL,
      status: PlayerStatus.INACTIVE,
    });
  });

  it("builds an AUTO payload without a status for Auto", () => {
    expect(fromStatusSelection(PLAYER_STATUS_SELECTION_AUTO)).toEqual({
      statusMode: PlayerStatusMode.AUTO,
    });
  });
});
