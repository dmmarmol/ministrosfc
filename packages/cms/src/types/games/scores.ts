/**
 * A team's goals in a game (spec 029): an integer from 0 up, or null for "no
 * score". Absent leaves the stored value alone on update. `z.coerce` alone would
 * turn null into 0, so null is matched first.
 */
import { z } from "zod";

export const teamScoreSchema = z
  .union([z.null(), z.coerce.number().int().min(0)])
  .optional();
