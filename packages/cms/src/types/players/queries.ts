/**
 * Request schemas for the player status routes (spec 025).
 */
import { z } from "zod";
import {
  GamesSort,
  OPTION_FILTER_ALL,
  PLAYER_GAME_STAT_MAX,
  PlayerStatus,
  PlayerStatusMode,
  Position,
} from "@ministrosfc/shared";
import { createError } from "../../middleware/error-handler";
import { ErrorCode } from "../../utils/error-codes";

/**
 * Body of PATCH /players/:id/status.
 *  - `{ statusMode: "AUTO" }`                      -> hand the status to the calculation
 *  - `{ statusMode: "MANUAL", status }`            -> pin a status
 *  - `{ status }` (legacy)                         -> same as MANUAL
 * The parsed value is normalised to `{ statusMode, status? }`.
 */
export const playerStatusChangeSchema = z
  .object({
    statusMode: z.enum(PlayerStatusMode).optional(),
    status: z.enum(PlayerStatus).optional(),
  })
  .superRefine((value, ctx) => {
    const mode = value.statusMode ?? PlayerStatusMode.MANUAL;
    if (mode === PlayerStatusMode.AUTO && value.status !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["status"],
        message: "El estado automático no admite un estado fijo.",
      });
    }
    if (mode === PlayerStatusMode.MANUAL && value.status === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["status"],
        message: "El estado es obligatorio cuando se fija manualmente.",
      });
    }
  })
  .transform((value) => ({
    statusMode: value.statusMode ?? PlayerStatusMode.MANUAL,
    status: value.status,
  }));

export type PlayerStatusChange = z.output<typeof playerStatusChangeSchema>;

/** Optional status fields of the admin player form (multipart create and PATCH /:id). */
export const playerStatusFormFields = {
  status: z.enum(PlayerStatus).optional(),
  statusMode: z.enum(PlayerStatusMode).optional(),
};

/** A pinned (MANUAL) mode needs a status; AUTO ignores any status that is sent. */
export function requireStatusForManualMode(
  value: { status?: PlayerStatus; statusMode?: PlayerStatusMode },
  ctx: z.RefinementCtx,
): void {
  if (value.statusMode === PlayerStatusMode.MANUAL && value.status === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["status"],
      message: "El estado es obligatorio cuando se fija manualmente.",
    });
  }
}

/* ------------------------------------------------------------------ */
/* Games played by a player (spec 039)                                 */
/* ------------------------------------------------------------------ */

const GAMES_LIMIT_OPTIONS = ["25", "50", "100", OPTION_FILTER_ALL] as const;

/** Query of GET /players/:id/games. `limit` is 25, 50, 100 or ALL (default 50). */
export const playerGamesQuerySchema = z.object({
  limit: z.preprocess(
    (value) => (value === "" || value === undefined ? "50" : String(value)),
    z.enum(GAMES_LIMIT_OPTIONS),
  ),
  sort: z.preprocess(
    (value) => (value === "" || value === undefined ? GamesSort.NEWEST : value),
    z.enum(GamesSort),
  ),
});

export type PlayerGamesQueryInput = z.output<typeof playerGamesQuerySchema>;

const gameStat = z
  .number()
  .int({ message: "Ingresá un número entero." })
  .min(0, { message: "El valor no puede ser negativo." })
  .max(PLAYER_GAME_STAT_MAX, {
    message: `El valor no puede superar ${PLAYER_GAME_STAT_MAX}.`,
  });

const playerGameUpdateRow = z.object({
  gameId: z.uuid(),
  position: z.enum(Position).nullable().optional(),
  goalsScored: gameStat.optional(),
  assists: gameStat.optional(),
  yellowCards: gameStat.optional(),
  redCards: gameStat.optional(),
});

/** The changed game rows sent with PATCH /players/:id (`gameId` is unique). */
export const playerGamesUpdateSchema = z
  .array(playerGameUpdateRow)
  .refine((rows) => new Set(rows.map((row) => row.gameId)).size === rows.length, {
    message: "Hay un partido repetido en los cambios.",
  });

export type PlayerGamesUpdateInput = z.output<typeof playerGamesUpdateSchema>;

/**
 * The `games` multipart field arrives as a JSON string. Returns the validated
 * rows, or throws a 400 VALIDATION_ERROR when it is not valid JSON or rows.
 */
export function parsePlayerGamesField(raw: unknown): PlayerGamesUpdateInput {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      throw createError(
        "Los cambios de partidos no tienen un formato válido.",
        400,
        ErrorCode.VALIDATION_ERROR,
      );
    }
  }
  const parsed = playerGamesUpdateSchema.safeParse(value);
  if (!parsed.success) {
    throw createError(
      parsed.error.issues[0]?.message ?? "Los cambios de partidos no son válidos.",
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }
  return parsed.data;
}
