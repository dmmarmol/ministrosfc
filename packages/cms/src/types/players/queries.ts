/**
 * Request schemas for the player status routes (spec 025).
 */
import { z } from "zod";
import { PlayerStatus, PlayerStatusMode } from "@ministrosfc/shared";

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
