/**
 * Request schemas for the settings routes. Defined once so the route, the
 * service and the tests share the same validation (constitution VII).
 */
import { z } from "zod";
import {
  AppSettingKey,
  type AppSettingDefinition,
} from "@ministrosfc/shared";

/** Body of PATCH /settings/:key. The value is validated against the registry entry. */
export const updateSettingBodySchema = z.object({
  value: z.unknown(),
});

export type UpdateSettingBody = z.infer<typeof updateSettingBodySchema>;

/** Spanish validation messages per setting. */
export const SETTING_INVALID_MESSAGES: Record<AppSettingKey, string> = {
  [AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES]:
    "La cantidad mínima de partidos debe ser un número entero entre 1 y 4.",
};

/** Builds the Zod schema that validates a value for one registry entry. */
export function settingValueSchema(definition: AppSettingDefinition) {
  return z
    .number(SETTING_INVALID_MESSAGES[definition.key])
    .int(SETTING_INVALID_MESSAGES[definition.key])
    .min(definition.min, SETTING_INVALID_MESSAGES[definition.key])
    .max(definition.max, SETTING_INVALID_MESSAGES[definition.key]);
}
