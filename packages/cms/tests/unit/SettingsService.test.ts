import { SettingsService } from "../../src/services/SettingsService";
import { AppSettingModel } from "../../src/models/AppSetting";
import { prisma } from "../../src/config/database";
import { AppSettingKey } from "@ministrosfc/shared";

const KEY = AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES;

describe("AppSettingModel.getValueOrDefault", () => {
  beforeEach(async () => {
    await prisma.appSetting.deleteMany();
  });
  afterAll(async () => {
    await prisma.appSetting.deleteMany();
  });

  it("returns the registry default (2) when no row is stored", async () => {
    expect(await AppSettingModel.getValueOrDefault(KEY)).toBe(2);
  });

  it("returns the stored value when a row exists", async () => {
    await prisma.appSetting.create({ data: { key: KEY, value: 3 } });
    expect(await AppSettingModel.getValueOrDefault(KEY)).toBe(3);
  });
});

describe("SettingsService.set validation", () => {
  beforeEach(async () => {
    await prisma.appSetting.deleteMany();
  });
  afterAll(async () => {
    await prisma.appSetting.deleteMany();
  });

  it.each([0, 5, 2.5, "a", null, undefined, NaN])("rejects %p", async (value) => {
    await expect(SettingsService.set(KEY, value, null)).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(await prisma.appSetting.count()).toBe(0);
  });

  it.each([1, 4])("accepts the boundary value %i", async (value) => {
    const result = await SettingsService.set(KEY, value, null);
    expect(result.value).toBe(value);
    expect(result.isDefault).toBe(false);
  });

  it("rejects an unknown key with SETTING_NOT_FOUND", async () => {
    await expect(SettingsService.set("nope.unknown", 2, null)).rejects.toMatchObject({
      statusCode: 404,
      code: "SETTING_NOT_FOUND",
    });
  });

  it("lists every registry entry with isDefault true when nothing is stored", async () => {
    const list = await SettingsService.list();
    expect(list).toEqual([
      expect.objectContaining({ key: KEY, value: 2, default: 2, min: 1, max: 4, isDefault: true }),
    ]);
  });
});
