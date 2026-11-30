/**
 * Request schemas for the participants routes. Defined once so the route,
 * the service and the tests share the same validation (constitution VII).
 */
import { z } from "zod";
import { Position } from "@ministrosfc/shared";

/**
 * Body of PATCH /games/:gameId/participants/:participantId/position and the
 * optional body of POST /games/:gameId/participants/:participantId.
 * `null` clears the position (or, when adding, falls back to the default).
 */
export const participantPositionBodySchema = z.object({
  position: z.enum(Position).nullable(),
});

export type ParticipantPositionBody = z.infer<
  typeof participantPositionBodySchema
>;

/** Optional-position variant used when adding a player to a game. */
export const addParticipantBodySchema = z
  .object({ position: z.enum(Position).nullable().optional() })
  .optional()
  .default({});
