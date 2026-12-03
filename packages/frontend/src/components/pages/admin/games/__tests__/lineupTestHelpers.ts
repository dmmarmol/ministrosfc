import { defineComponent, h, type Component } from "vue";
import { PlayerType, Position } from "@ministrosfc/shared";
import {
  provideGameLineup,
  type GameLineup,
  type LineupPlayerSnapshot,
} from "~/composables/useGameLineup";

/** Renders `child` below a parent that provides the lineup, as GameForm does. */
export function withLineup(
  child: Component,
  props: Record<string, unknown>,
  lineup: GameLineup,
) {
  return defineComponent({
    setup() {
      provideGameLineup(lineup);
      return () => h(child, props);
    },
  });
}

export function snapshot(
  id: string,
  over: Partial<LineupPlayerSnapshot> = {},
): LineupPlayerSnapshot {
  return {
    id,
    firstName: `Nombre${id}`,
    lastName: `Apellido${id}`,
    nickname: "",
    jerseyNumber: null,
    playerType: PlayerType.REGISTERED,
    position: Position.CB,
    ...over,
  };
}
