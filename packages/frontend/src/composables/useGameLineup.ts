import {
  computed,
  inject,
  provide,
  ref,
  type InjectionKey,
  type Ref,
} from "vue";
import type {
  GameParticipant,
  GameParticipantInput,
  PlayerType,
  Position,
} from "@ministrosfc/shared";

/**
 * Staged lineup of the game being created or edited (spec 029): the players
 * the admin picked, with the position and stats typed in the table. Nothing
 * here is stored until the game form is saved.
 */

export type LineupStatKey =
  | "goalsScored"
  | "assists"
  | "yellowCards"
  | "redCards";

/** Display-only data about the player, never sent to the server. */
export interface LineupPlayerSnapshot {
  id: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  jerseyNumber: number | null;
  playerType: PlayerType;
  invitedByName?: string | null;
  /** The player's own default position */
  position?: Position | null;
}

export interface LineupRow {
  playerId: string;
  player: LineupPlayerSnapshot;
  /** Position chosen for this game; null = the player's default */
  position: Position | null;
  goalsScored: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  /** Set for rows that already exist on the game (edit screen). Informational. */
  savedParticipantId?: string;
}

export interface GameLineup {
  rows: Ref<LineupRow[]>;
  count: Ref<number>;
  goalsTotal: Ref<number>;
  excludedIds: Ref<string[]>;
  add: (player: LineupPlayerSnapshot) => void;
  remove: (playerId: string) => void;
  setPosition: (playerId: string, position: Position | null) => void;
  /** Returns false (and changes nothing) unless value is an integer >= 0 */
  setStat: (playerId: string, key: LineupStatKey, value: number) => boolean;
  reset: (rows: LineupRow[]) => void;
  toPayload: () => GameParticipantInput[];
}

export function useGameLineup(initialRows: LineupRow[] = []): GameLineup {
  const rows = ref<LineupRow[]>(initialRows.map((row) => ({ ...row })));

  const count = computed(() => rows.value.length);
  const goalsTotal = computed(() =>
    rows.value.reduce((sum, row) => sum + row.goalsScored, 0),
  );
  const excludedIds = computed(() => rows.value.map((row) => row.playerId));

  function find(playerId: string): LineupRow | undefined {
    return rows.value.find((row) => row.playerId === playerId);
  }

  function add(player: LineupPlayerSnapshot) {
    if (find(player.id)) return;
    rows.value = [
      ...rows.value,
      <LineupRow>{
        playerId: player.id,
        player,
        position: null,
        goalsScored: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
      },
    ];
  }

  function remove(playerId: string) {
    rows.value = rows.value.filter((row) => row.playerId !== playerId);
  }

  function setPosition(playerId: string, position: Position | null) {
    const row = find(playerId);
    if (row) row.position = position;
  }

  function setStat(playerId: string, key: LineupStatKey, value: number) {
    if (!Number.isInteger(value) || value < 0) return false;
    const row = find(playerId);
    if (!row) return false;
    row[key] = value;
    return true;
  }

  function reset(next: LineupRow[]) {
    rows.value = next.map((row) => ({ ...row }));
  }

  function toPayload(): GameParticipantInput[] {
    return rows.value.map((row) => ({
      playerId: row.playerId,
      position: row.position,
      goalsScored: row.goalsScored,
      assists: row.assists,
      yellowCards: row.yellowCards,
      redCards: row.redCards,
    }));
  }

  return {
    rows,
    count,
    goalsTotal,
    excludedIds,
    add,
    remove,
    setPosition,
    setStat,
    reset,
    toPayload,
  };
}

/** Rows for the edit screen, from the participants already on the game. */
export function lineupRowsFromParticipants(
  participants: GameParticipant[],
): LineupRow[] {
  return participants.map((participant) => ({
    playerId: participant.playerId,
    savedParticipantId: participant.id,
    position: participant.position ?? null,
    goalsScored: participant.goalsScored ?? 0,
    assists: participant.assists ?? 0,
    yellowCards: participant.yellowCards ?? 0,
    redCards: participant.redCards ?? 0,
    player: {
      id: participant.player?.id ?? participant.playerId,
      firstName: participant.player?.firstName ?? "",
      lastName: participant.player?.lastName ?? "",
      nickname: participant.player?.nickname ?? "",
      jerseyNumber: participant.player?.jerseyNumber ?? null,
      playerType: participant.player?.playerType as PlayerType,
      invitedByName: participant.player?.invitedByName ?? null,
      position: participant.player?.position ?? null,
    },
  }));
}

const GAME_LINEUP_KEY: InjectionKey<GameLineup> = Symbol("game-lineup");

/** Made available to the add control and the table by the game form. */
export function provideGameLineup(lineup: GameLineup) {
  provide(GAME_LINEUP_KEY, lineup);
}

export function useInjectedGameLineup(): GameLineup {
  const lineup = inject(GAME_LINEUP_KEY);
  if (!lineup) {
    throw new Error("useInjectedGameLineup() needs a GameForm ancestor.");
  }
  return lineup;
}
