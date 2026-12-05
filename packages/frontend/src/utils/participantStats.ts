/**
 * The four per-game stats of a participant, in table order. Shared by the game
 * form participants table and the admin player games table so both show the
 * same icons, headers and tooltips (i18n keys live under `adminPlayerGames`).
 */
export type ParticipantStatField =
  | "goalsScored"
  | "assists"
  | "yellowCards"
  | "redCards";

export interface ParticipantStatDef {
  field: ParticipantStatField;
  icon: string;
  /** Short word shown next to the icon in the header, when there is one. */
  shortKey?: string;
  /** Full name, used as tooltip and accessible label. */
  labelKey: string;
  /** Text shown for a zero value. */
  emptyText: string;
}

export const PARTICIPANT_STATS: readonly ParticipantStatDef[] = [
  { field: "goalsScored", icon: "⚽", shortKey: "adminPlayerGames.golCorto", labelKey: "adminPlayerGames.goles", emptyText: "0" },
  { field: "assists", icon: "🎯", shortKey: "adminPlayerGames.asistCorto", labelKey: "adminPlayerGames.asistencias", emptyText: "-" },
  { field: "yellowCards", icon: "🟨", labelKey: "adminPlayerGames.amarillas", emptyText: "0" },
  { field: "redCards", icon: "🟥", labelKey: "adminPlayerGames.rojas", emptyText: "0" },
];
