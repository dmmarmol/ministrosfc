/**
 * SettingsService (spec 025): registry-backed admin settings. The registry in
 * `@ministrosfc/shared` defines each key, default and range; the database only
 * stores overrides.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../config/database";
import { createError } from "../middleware/error-handler";
import { ErrorCode } from "../utils/error-codes";
import { AppSettingModel } from "../models/AppSetting";
import { PlayerStatusService } from "./PlayerStatusService";
import {
  APP_SETTING_DEFINITIONS,
  AppSettingKey,
  findAppSettingDefinition,
  isBooleanSettingDefinition,
  type AppSettingDTO,
  type AppSettingDefinition,
} from "@ministrosfc/shared";
import type { RecalculationResult } from "../types/players/internal";
import {
  SETTING_INVALID_MESSAGES,
  settingValueSchema,
} from "../types/settings";

function requireDefinition(key: string): AppSettingDefinition {
  const definition = findAppSettingDefinition(key);
  if (!definition) {
    throw createError(
      "No se encontró la configuración.",
      404,
      ErrorCode.SETTING_NOT_FOUND,
    );
  }
  return definition;
}

function toDto(
  definition: AppSettingDefinition,
  row: { value: unknown; updatedAt: Date } | null | undefined,
): AppSettingDTO {
  if (isBooleanSettingDefinition(definition)) {
    const stored = typeof row?.value === "boolean" ? row.value : null;
    return {
      key: definition.key,
      type: "boolean",
      section: definition.section,
      value: stored ?? definition.default,
      default: definition.default,
      isDefault: stored === null,
      updatedAt: stored === null || !row ? null : row.updatedAt.toISOString(),
    };
  }
  const stored = typeof row?.value === "number" ? row.value : null;
  return {
    key: definition.key,
    type: "integer",
    section: definition.section,
    value: stored ?? definition.default,
    default: definition.default,
    min: definition.min,
    max: definition.max,
    isDefault: stored === null,
    updatedAt: stored === null || !row ? null : row.updatedAt.toISOString(),
  };
}

export const SettingsService = {
  /**
   * Every setting for an admin view; only the definitions marked `public`
   * otherwise. A setting is admin-only unless `public: true` is set in the
   * registry.
   */
  async list(options: { adminView: boolean }): Promise<AppSettingDTO[]> {
    const rows = await AppSettingModel.findAll();
    const byKey = new Map(rows.map((row) => [row.key, row]));
    return APP_SETTING_DEFINITIONS.filter(
      (definition) => options.adminView || definition.public,
    ).map((definition) => toDto(definition, byKey.get(definition.key)));
  },

  /**
   * Whether a boolean setting (feature flag) is on: the stored value, or the
   * registry default when no row exists. Throws for a key that is not a
   * boolean setting.
   */
  async isEnabled(key: AppSettingKey): Promise<boolean> {
    return AppSettingModel.getBooleanOrDefault(key);
  },

  /** Validates against the registry and stores the value (no side effects). */
  async set(
    key: string,
    value: unknown,
    userId: string | null,
    tx?: Prisma.TransactionClient,
  ): Promise<AppSettingDTO> {
    const definition = requireDefinition(key);
    const parsed = settingValueSchema(definition).safeParse(value);
    if (!parsed.success) {
      throw createError(
        SETTING_INVALID_MESSAGES[definition.key],
        400,
        ErrorCode.VALIDATION_ERROR,
      );
    }
    const row = await AppSettingModel.upsert(key, parsed.data, userId, tx);
    return toDto(definition, row);
  },

  /**
   * Saves a setting and applies what depends on it. Changing the minimum games
   * recalculates every AUTO player in the same transaction, so a failed
   * recalculation rolls the value back and the page never shows a value the
   * roster does not reflect.
   */
  async update(
    key: string,
    value: unknown,
    userId: string | null,
  ): Promise<{ setting: AppSettingDTO; recalculated?: RecalculationResult }> {
    const result = await prisma.$transaction(async (tx) => {
      const setting = await SettingsService.set(key, value, userId, tx);
      const recalculated =
        key === AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES
          ? await PlayerStatusService.recalculate("settings-changed", tx)
          : undefined;
      return { setting, recalculated };
    });

    // Caches are cleared only after the commit
    if (result.recalculated) {
      await PlayerStatusService.invalidateCachesIfChanged(result.recalculated);
    }
    return result;
  },
};
