/**
 * Request schemas for the settings routes. Defined once so the route, the
 * service and the tests share the same validation (constitution VII).
 */
import { z } from "zod";
import {
  AppSettingKey,
  isBooleanSettingDefinition,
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
  [AppSettingKey.FEATURE_STATISTICS_PUBLIC]:
    "El valor debe ser verdadero o falso.",
};

/**
 * Builds the Zod schema that validates a value for one registry entry:
 * a bounded integer for `integer` settings, a strict boolean for `boolean`
 * settings (no coercion: `1` and `"true"` are rejected).
 */
export function settingValueSchema(definition: AppSettingDefinition) {
  const message = SETTING_INVALID_MESSAGES[definition.key];
  if (isBooleanSettingDefinition(definition)) {
    return z.boolean(message);
  }
  return z
    .number(message)
    .int(message)
    .min(definition.min, message)
    .max(definition.max, message);
}
