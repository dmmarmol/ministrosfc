import type { OptionItem, SelectItem } from "./api";
import type { ConfirmationStatus } from "./game-participant";
import type { OpponentTeam } from "./opponent-team";
import type { PlayerType, Position } from "./player";
import type { PlaygroundOption } from "./playground";
import { OPTION_FILTER_ALL } from "../constants/players";

export enum GameStatus {
  SCHEDULED = "SCHEDULED",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum GameResult {
  WIN = "WIN",
  LOSS = "LOSS",
  DRAW = "DRAW",
}

/**
 * The type of competition for a game or tournament.
 * Used on both Game.competitionType and Tournament.competitionType (replacing TournamentFormat).
 * The values are kept aligned with the CMS Prisma enum.
 */
export enum CompetitionType {
  FRIENDLY = "FRIENDLY",
  LEAGUE = "LEAGUE",
  CUP = "CUP",
  PLAYOFF = "PLAYOFF",
}

export const competitionTypeLabels: Record<CompetitionType, string> = {
  [CompetitionType.FRIENDLY]: "Amistoso",
  [CompetitionType.LEAGUE]: "Liga",
  [CompetitionType.CUP]: "Copa",
  [CompetitionType.PLAYOFF]: "Eliminatoria",
};

export const competitionTypeItems: SelectItem[] = Object.values(
  CompetitionType,
).map((value) => ({
  value,
  label: competitionTypeLabels[value],
}));

export const FORMATIONS = [
  "4-4-2",
  "4-3-3",
  "4-2-3-1",
  "4-5-1",
  "4-1-4-1",
  "4-3-2-1",
  "4-4-1-1",
  "3-4-3",
  "3-5-2",
  "3-4-2-1",
  "5-3-2",
  "5-4-1",
  "5-2-3",
  "4-2-4",
] as const;

export type FormationCode = (typeof FORMATIONS)[number];

/** Server-computed signup state returned in `GET /api/v1/games` for PLAYER callers only. */
export type GameSignupState = "available" | "signed_up" | "full";

export interface AdvancedStats {
  possession?: number;
  shotsOnTarget?: number;
  fouls?: number;
}

export interface Game {
  id: string;
  opponentTeam: OpponentTeam;
  opponentTeamId: string;
  tournamentId?: string | null;
  date: string;
  time?: string | null;
  location?: string | null;
  playgroundId?: string | null;
  playground?: PlaygroundOption | null;
  competitionType: CompetitionType;
  status: GameStatus;
  homeTeamScore?: number | null;
  awayTeamScore?: number | null;
  possession?: number | null;
  shotsOnTarget?: number | null;
  fouls?: number | null;
  notes?: string | null;
  // Feature 014: game signup fields (read-only, server-generated)
  maxPlayers: number | null;
  participants: GameParticipant[];
  slug: string;
  lineup: FormationCode | null;
  endDate: string;
  /** Server-computed for PLAYER callers; absent for guests and non-PLAYER roles. Never in DTOs. */
  currentPlayerStatus?: GameSignupState | null;
  createdAt: string;
  updatedAt: string;
}

export interface GameParticipant {
  assists: number;
  confirmationStatus: ConfirmationStatus;
  confirmedAt: string | null;
  confirmedBy: string | null;
  confirmedById: string | null;
  createdAt: string;
  gameId: string;
  goalsScored: number;
  id: string;
  invitedByName: string | null;
  isStarter: boolean | null;
  minutesPlayed: number | null;
  notes: string | null;
  /** Position played in this game (seeded from the player's default). */
  position: Position | null;
  player: {
    firstName: string;
    id: string;
    invitedById: string;
    invitedByName?: string;
    jerseyNumber: number | null;
    lastName: string;
    nickname: string;
    playerType: PlayerType;
    position: Position | null;
  };
  playerId: string;
  redCards: number;
  updatedAt: string;
  yellowCards: number;
}

export type AdminGame = Omit<Game, "opponentTeam"> & {
  opponentTeam: OptionItem | null;
  tournament: OptionItem | null;
  confirmedCount: number | null;
};

export interface GameListQuery {
  page?: number;
  /** Absent or empty = no cap (every matching game, `page` ignored). */
  limit?: number;
  /** UTC calendar year of the game date. */
  year?: number;
  status?: GameStatus | typeof OPTION_FILTER_ALL;
  result?: GameResult | typeof OPTION_FILTER_ALL;
  opponentTeamId?: string;
}

/**
 * One desired participant when saving a game. The full lineup travels with the
 * game in a single request (spec 029).
 */
export interface GameParticipantInput {
  /** Player uuid. Unique within the array. */
  playerId: string;
  /**
   * New participant: null/absent = the player's default position.
   * Participant already on the game: absent = unchanged, null = reset to the default.
   */
  position?: Position | null;
  /** Integers >= 0, default 0. */
  goalsScored?: number;
  assists?: number;
  yellowCards?: number;
  redCards?: number;
}

export interface GameCreatePayload {
  opponentTeamId: string;
  tournamentId?: string;
  date: string;
  time?: string;
  location?: string;
  competitionType?: CompetitionType;
  lineup?: FormationCode;
  notes?: string;
  playgroundId?: string | null;
  maxPlayers?: number | null;
  /** Created with the game in one transaction. */
  participants?: GameParticipantInput[];
  /** Goals scored by Ministros FC / by the rival. null or absent = no score. */
  homeTeamScore?: number | null;
  awayTeamScore?: number | null;
  // endDate is server-generated (date + 100 min) — do NOT include in payloads
}

export interface GameUpdatePayload {
  date?: string;
  location?: string;
  competitionType?: CompetitionType;
  status?: GameStatus;
  homeTeamScore?: number | null;
  awayTeamScore?: number | null;
  possession?: number;
  shotsOnTarget?: number;
  fouls?: number;
  notes?: string;
  tournamentId?: string;
  maxPlayers?: number | null;
  lineup?: FormationCode | null;
  opponentTeamId?: string;
  playgroundId?: string | null;
  // endDate is server-generated (date + 100 min) — do NOT include in payloads
  /** The full desired lineup. Absent = participants untouched; [] = remove everyone. */
  participants?: GameParticipantInput[];
}
