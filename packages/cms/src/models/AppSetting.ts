/**
 * AppSetting: persistence for admin-editable settings. Only overrides are
 * stored; `getValueOrDefault` falls back to the registry default.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../config/database";
import {
  findAppSettingDefinition,
  isBooleanSettingDefinition,
  isIntegerSettingDefinition,
} from "@ministrosfc/shared";

type Db = Prisma.TransactionClient | typeof prisma;

export const AppSettingModel = {
  async findByKey(key: string, db: Db = prisma) {
    return db.appSetting.findUnique({ where: { key } });
  },

  async findAll(db: Db = prisma) {
    return db.appSetting.findMany();
  },

  async upsert(
    key: string,
    value: Prisma.InputJsonValue,
    updatedById: string | null,
    db: Db = prisma,
  ) {
    return db.appSetting.upsert({
      where: { key },
      create: { key, value, updatedById },
      update: { value, updatedById },
    });
  },

  /** Stored integer value, else the registry default. Throws for an unknown or non-integer key. */
  async getValueOrDefault(key: string, db: Db = prisma): Promise<number> {
    const definition = findAppSettingDefinition(key);
    if (!definition) throw new Error(`Unknown setting key: ${key}`);
    if (!isIntegerSettingDefinition(definition)) {
      throw new Error(`Setting ${key} is not an integer setting`);
    }
    const row = await db.appSetting.findUnique({ where: { key } });
    return typeof row?.value === "number" ? row.value : definition.default;
  },

  /** Stored boolean value, else the registry default (missing row = default). Throws for an unknown or non-boolean key. */
  async getBooleanOrDefault(key: string, db: Db = prisma): Promise<boolean> {
    const definition = findAppSettingDefinition(key);
    if (!definition) throw new Error(`Unknown setting key: ${key}`);
    if (!isBooleanSettingDefinition(definition)) {
      throw new Error(`Setting ${key} is not a boolean setting`);
    }
    const row = await db.appSetting.findUnique({ where: { key } });
    return typeof row?.value === "boolean" ? row.value : definition.default;
  },
};
