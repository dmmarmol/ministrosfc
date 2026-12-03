/**
 * Query schema for GET /api/v1/games (specs 024, 030). Defined once so the
 * route, the service and the tests share the same validation (constitution VII).
 *
 * `limit` and `page` are the project-wide pagination params. An absent or empty
 * `limit` means "no cap": every matching game is returned and `page` is ignored.
 */
import { z } from "zod";
import { GameStatus } from "@prisma/client";
import { GameResult, OPTION_FILTER_ALL } from "@ministrosfc/shared";

const emptyAsAll = (value: unknown) => (value === "" ? OPTION_FILTER_ALL : value);
const emptyAsUndefined = (value: unknown) =>
  value === "" || value === undefined ? undefined : value;

export const gameFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.preprocess(emptyAsUndefined, z.coerce.number().int().min(1).optional()),
  year: z.preprocess(
    emptyAsUndefined,
    z.coerce.number().int().min(1900).max(2100).optional(),
  ),
  status: z.preprocess(
    emptyAsAll,
    z.union([z.enum(GameStatus), z.literal(OPTION_FILTER_ALL)]).optional(),
  ),
  result: z.preprocess(
    emptyAsAll,
    z.union([z.enum(GameResult), z.literal(OPTION_FILTER_ALL)]).optional(),
  ),
  tournamentId: z.string().optional(),
  opponentTeamId: z.preprocess(
    emptyAsAll,
    z.union([z.uuid(), z.literal(OPTION_FILTER_ALL)]).optional(),
  ),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export type GameFilterQuery = z.infer<typeof gameFilterSchema>;
