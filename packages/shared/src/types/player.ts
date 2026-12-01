import { OPTION_FILTER_ALL } from "../constants/players";

export enum PlayerType {
  REGISTERED = "REGISTERED",
  GUEST = "GUEST",
}

export enum PlayerStatus {
  ACTIVE = "ACTIVE",
  INACTIVE = "INACTIVE",
}

/**
 * Who owns `Player.status` (spec 025). AUTO: recalculated from the team's recent games.
 * MANUAL: pinned by an admin. Only the admin panel ever sees this value.
 */
export enum PlayerStatusMode {
  AUTO = "AUTO",
  MANUAL = "MANUAL",
}

/** Value of the admin status dropdown: a pinned status, or `AUTO`. */
export const PLAYER_STATUS_SELECTION_AUTO = "AUTO" as const;
export type PlayerStatusSelection =
  | PlayerStatus
  | typeof PLAYER_STATUS_SELECTION_AUTO;

/** Body of `PATCH /players/:id/status`. */
export type PlayerStatusChangePayload =
  | { statusMode: PlayerStatusMode.AUTO; status?: undefined }
  | { statusMode: PlayerStatusMode.MANUAL; status: PlayerStatus };

/**
 * Player position codes following Pro Evolution Soccer (PES) naming.
 * GK=Portero, CB=Defensa Central, RB/LB=Lateral, RWB/LWB=Carrilero,
 * DMF=Mediocampista Defensivo, CMF=Central, AMF=Ofensivo, RMF/LMF=Lateral medio,
 * SS=Segundo Delantero, CF=Delantero Centro, RWF/LWF=Extremo.
 */
export enum Position {
  GK = "GK" /** Portero */,
  CB = "CB" /** Defensa Central */,
  RB = "RB" /** Lateral Derecho */,
  LB = "LB" /** Lateral Izquierdo */,
  RWB = "RWB" /** Carrilero Derecho */,
  LWB = "LWB" /** Carrilero Izquierdo */,
  DMF = "DMF" /** Mediocampista Defensivo */,
  CMF = "CMF" /** Mediocampista Central */,
  AMF = "AMF" /** Mediocampista Ofensivo */,
  RMF = "RMF" /** Mediocampista Derecho */,
  LMF = "LMF" /** Mediocampista Izquierdo */,
  SS = "SS" /** Segundo Delantero */,
  CF = "CF" /** Delantero Centro */,
  RWF = "RWF" /** Extremo Derecho */,
  LWF = "LWF" /** Extremo Izquierdo */,
}

/**
 * Canonical sort order for positions, following the enum declaration order.
 * ASC uses this order directly; DESC is the reverse.
 */
export const positionOrderMap: Record<Position, number> = Object.values(
  Position,
).reduce(
  (acc, position, index) => {
    acc[position] = index;
    return acc;
  },
  {} as Record<Position, number>,
);

export const PositionDisplayName = {
  [Position.GK]: "Arquero",
  [Position.CB]: "Defensa Central",
  [Position.RB]: "Lateral Derecho",
  [Position.LB]: "Lateral Izquierdo",
  [Position.RWB]: "Carrilero Derecho",
  [Position.LWB]: "Carrilero Izquierdo",
  [Position.DMF]: "Mediocampista Defensivo",
  [Position.CMF]: "Mediocampista Central",
  [Position.AMF]: "Mediocampista Ofensivo",
  [Position.RMF]: "Mediocampista Derecho",
  [Position.LMF]: "Mediocampista Izquierdo",
  [Position.SS]: "Segundo Delantero",
  [Position.RWF]: "Extremo Derecho",
  [Position.LWF]: "Extremo Izquierdo",
  [Position.CF]: "Delantero Centro",
} as const;

/** Maps each Position enum value to its short code string. */
export const positionMap: Record<Position, string> = {
  [Position.GK]: "GK",
  [Position.CB]: "CB",
  [Position.RB]: "RB",
  [Position.LB]: "LB",
  [Position.RWB]: "RWB",
  [Position.LWB]: "LWB",
  [Position.DMF]: "DMF",
  [Position.CMF]: "CMF",
  [Position.AMF]: "AMF",
  [Position.RMF]: "RMF",
  [Position.LMF]: "LMF",
  [Position.SS]: "SS",
  [Position.CF]: "CF",
  [Position.RWF]: "RWF",
  [Position.LWF]: "LWF",
};

/** Maps Spanish informal position names (lowercase) to their Position enum value. */
export const spanishPositionMap: Record<string, Position> = {
  portero: Position.GK,
  arquero: Position.GK,
  golero: Position.GK,
  "defensa central": Position.CB,
  defensa: Position.CB,
  zaguero: Position.CB,
  central: Position.CB,
  "lateral derecho": Position.RB,
  "lateral izquierdo": Position.LB,
  "carrilero derecho": Position.RWB,
  "carrilero izquierdo": Position.LWB,
  "mediocampista defensivo": Position.DMF,
  "mediocampista central": Position.CMF,
  mediocampista: Position.CMF,
  "mediocampista ofensivo": Position.AMF,
  enganche: Position.AMF,
  "mediocampista derecho": Position.RMF,
  "mediocampista izquierdo": Position.LMF,
  "segundo delantero": Position.SS,
  "delantero centro": Position.CF,
  delantero: Position.CF,
  "extremo derecho": Position.RWF,
  "extremo izquierdo": Position.LWF,
};

/**
 * Line of play a position belongs to. Wing-backs (RWB, LWB) count as
 * midfielders; RB and LB count as defenders.
 */
export enum PositionGroup {
  GOALKEEPER = "GOALKEEPER",
  DEFENDER = "DEFENDER",
  MIDFIELDER = "MIDFIELDER",
  FORWARD = "FORWARD",
}

/** Canonical order of the groups (goalkeeper first, forwards last). */
export const POSITION_GROUP_ORDER: readonly PositionGroup[] = [
  PositionGroup.GOALKEEPER,
  PositionGroup.DEFENDER,
  PositionGroup.MIDFIELDER,
  PositionGroup.FORWARD,
];

/** Exhaustive map: adding a Position without a group fails to compile. */
export const POSITION_GROUP: Record<Position, PositionGroup> = {
  [Position.GK]: PositionGroup.GOALKEEPER,
  [Position.CB]: PositionGroup.DEFENDER,
  [Position.RB]: PositionGroup.DEFENDER,
  [Position.LB]: PositionGroup.DEFENDER,
  [Position.RWB]: PositionGroup.MIDFIELDER,
  [Position.LWB]: PositionGroup.MIDFIELDER,
  [Position.DMF]: PositionGroup.MIDFIELDER,
  [Position.CMF]: PositionGroup.MIDFIELDER,
  [Position.AMF]: PositionGroup.MIDFIELDER,
  [Position.RMF]: PositionGroup.MIDFIELDER,
  [Position.LMF]: PositionGroup.MIDFIELDER,
  [Position.SS]: PositionGroup.FORWARD,
  [Position.CF]: PositionGroup.FORWARD,
  [Position.RWF]: PositionGroup.FORWARD,
  [Position.LWF]: PositionGroup.FORWARD,
};

/** Group of a position code, or null when the value is empty or unknown. */
export function positionGroupOf(
  position: Position | string | null | undefined,
): PositionGroup | null {
  if (!position) return null;
  return POSITION_GROUP[position as Position] ?? null;
}

export enum Foot {
  LEFT = "LEFT",
  RIGHT = "RIGHT",
  AMBIDEXTROUS = "AMBIDEXTROUS",
}

export interface Contact {
  id: string;
  playerId: string;
  phone?: string | null;
  whatsapp?: string | null;
  emergencyContact?: string | null;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  address: string | null;
  playerType: PlayerType;
  status: PlayerStatus;
  /** Admin/editor responses only; never present on public payloads. */
  statusMode?: PlayerStatusMode;
  invitedById: string | null;
  invitedByName?: string | null;
  /** Default position (seeds new appearances; fallback for currentPosition). */
  position: Position | null;
  /** Latest played position, else the default. Derived by the API, read-only. */
  currentPosition?: Position | null;
  jerseyNumber: number | null;
  dateOfBirth: string | null;
  height: number | null;
  dominantFoot: Foot | null;
  photoUrl: string | null;
  contactInfo: Contact | null;
  createdAt: string;
  updatedAt: string;
}

export interface PlayerPublic extends Pick<
  Player,
  | "id"
  | "firstName"
  | "lastName"
  | "nickname"
  | "position"
  | "currentPosition"
  | "jerseyNumber"
  | "photoUrl"
  | "playerType"
  | "status"
> {}

export interface PlayerCreateDTO {
  firstName: string;
  lastName: string;
  nickname?: string;
  address?: string;
  playerType?: PlayerType;
  position?: Position;
  jerseyNumber?: number;
  dateOfBirth?: string;
  height?: number;
  dominantFoot?: Foot;
  nationalId?: string;
  photoUrl?: string;
  invitedById?: string;
  contact?: {
    phone?: string;
    whatsapp?: string;
    emergencyContact?: string;
  };
}

export interface PlayerUpdateDTO extends Partial<PlayerCreateDTO> {
  status?: PlayerStatus;
  statusMode?: PlayerStatusMode;
}

export interface PlayerListQuery {
  page?: number;
  limit?: number;
  status?: PlayerStatus | typeof OPTION_FILTER_ALL;
  position?: Position;
  search?: string;
  playerType?: PlayerType;
  extend?: string | string[];
}
