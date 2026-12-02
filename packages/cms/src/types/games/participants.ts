/**
 * Request schema for the participants sent with a game (spec 029). Defined
 * once so the routes, the service and the tests share the same validation
 * (constitution VII). Mirrors `GameParticipantInput` in @ministrosfc/shared.
 */
import { z } from "zod";
import { Position, type GameParticipantInput } from "@ministrosfc/shared";

const nonNegativeInt = z.coerce.number().int().min(0);

export const gameParticipantInputSchema = z.object({
  playerId: z.uuid("Debe tener un formato UUID válido."),
  // New participant: null/absent = the player's default position.
  // Existing participant: absent = unchanged, null = reset to the default.
  position: z.enum(Position).nullable().optional(),
  goalsScored: nonNegativeInt.default(0),
  assists: nonNegativeInt.default(0),
  yellowCards: nonNegativeInt.default(0),
  redCards: nonNegativeInt.default(0),
});

export const gameParticipantsInputSchema = z.array(gameParticipantInputSchema);

/** Parsed shape (stats always present). */
export type ParsedGameParticipantInput = z.infer<typeof gameParticipantInputSchema>;

// Compile-time check: the parsed shape is assignable to the shared contract.
const _contract: GameParticipantInput[] = [] as ParsedGameParticipantInput[];
void _contract;
