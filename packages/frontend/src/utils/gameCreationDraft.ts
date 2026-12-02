import type { CompetitionType } from "@ministrosfc/shared";
import type { LineupRow } from "~/composables/useGameLineup";

const STORAGE_KEY = "admin-game-creation-draft";

export interface GameCreationDraft {
  opponentTeamId: string;
  date: string;
  time: string;
  playgroundId: string | null;
  maxPlayers: number | null;
  competitionType: CompetitionType;
  tournamentId: string;
  /** Player ids; kept for drafts saved before the lineup rows were staged */
  participantIds: string[];
  /** The staged lineup (player snapshot, position, stats) */
  participants?: LineupRow[];
  homeTeamScore?: number | null;
  awayTeamScore?: number | null;
  newOpponentTeamId?: string;
  returnUrl?: string;
}

interface GameCreationDraftInput {
  opponentTeamId?: string;
  date?: string;
  time?: string;
  playgroundId?: string | null;
  maxPlayers?: number | null;
  competitionType?: CompetitionType;
  tournamentId?: string;
  participantIds?: readonly string[];
  participants?: readonly LineupRow[];
  homeTeamScore?: number | null;
  awayTeamScore?: number | null;
  returnUrl?: string;
}

function readStoredDraft(): GameCreationDraft | null {
  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (!stored) return null;

  try {
    return JSON.parse(stored) as GameCreationDraft;
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function saveGameCreationDraft(input: GameCreationDraftInput): void {
  const draft: GameCreationDraft = {
    opponentTeamId: input.opponentTeamId ?? "",
    date: input.date ?? "",
    time: input.time ?? "",
    playgroundId: input.playgroundId ?? null,
    maxPlayers: input.maxPlayers ?? null,
    competitionType: input.competitionType ?? "FRIENDLY",
    tournamentId: input.tournamentId ?? "",
    participantIds:
      input.participantIds?.slice() ??
      (input.participants ?? []).map((participant) => participant.playerId),
    participants: input.participants?.map((row) => ({ ...row })),
    homeTeamScore: input.homeTeamScore ?? null,
    awayTeamScore: input.awayTeamScore ?? null,
    returnUrl: input.returnUrl,
  };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

export function attachCreatedTeamToGameDraft(teamId: string): void {
  const draft = readStoredDraft();
  if (!draft) return;

  draft.newOpponentTeamId = teamId;
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

export function consumeGameCreationDraft(): GameCreationDraft | null {
  const draft = readStoredDraft();
  sessionStorage.removeItem(STORAGE_KEY);
  return draft;
}
