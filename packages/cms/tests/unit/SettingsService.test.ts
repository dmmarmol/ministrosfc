import { SettingsService } from "../../src/services/SettingsService";
import { AppSettingModel } from "../../src/models/AppSetting";
import { prisma } from "../../src/config/database";
import { PlayerStatusService } from "../../src/services/PlayerStatusService";
import { AppSettingKey } from "@ministrosfc/shared";

const KEY = AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES;
const FLAG = AppSettingKey.FEATURE_STATISTICS_PUBLIC;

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
    const list = await SettingsService.list({ adminView: true });
    expect(list).toEqual([
      expect.objectContaining({ key: KEY, value: 2, default: 2, min: 1, max: 4, isDefault: true }),
      expect.objectContaining({ key: FLAG, value: true, default: true, isDefault: true }),
    ]);
  });
});

describe("SettingsService boolean settings and visibility", () => {
  beforeEach(async () => {
    await prisma.appSetting.deleteMany();
  });
  afterAll(async () => {
    await prisma.appSetting.deleteMany();
  });

  it("builds a boolean DTO without min and max", async () => {
    const list = await SettingsService.list({ adminView: true });
    const flag = list.find((s) => s.key === FLAG)!;
    expect(flag.type).toBe("boolean");
    expect(flag).not.toHaveProperty("min");
    expect(flag).not.toHaveProperty("max");
  });

  it("lists only public settings when the view is not an admin view", async () => {
    const list = await SettingsService.list({ adminView: false });
    expect(list.map((s) => s.key).sort()).toEqual([FLAG, KEY].sort());
  });

  it("isEnabled is true when no row exists (the flag defaults to on)", async () => {
    expect(await SettingsService.isEnabled(FLAG)).toBe(true);
  });

  it("isEnabled is false with a stored false", async () => {
    await prisma.appSetting.create({ data: { key: FLAG, value: false } });
    expect(await SettingsService.isEnabled(FLAG)).toBe(false);
  });

  it("isEnabled is true with a stored true", async () => {
    await prisma.appSetting.create({ data: { key: FLAG, value: true } });
    expect(await SettingsService.isEnabled(FLAG)).toBe(true);
  });

  it("isEnabled rejects a key that is not a boolean setting", async () => {
    await expect(SettingsService.isEnabled(KEY)).rejects.toThrow();
  });

  it("changing the flag does not recalculate player statuses", async () => {
    const spy = jest.spyOn(PlayerStatusService, "recalculate");
    const result = await SettingsService.update(FLAG, false, null);
    expect(result.recalculated).toBeUndefined();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it.each([1, "true", null, undefined])("set rejects %p for the flag", async (value) => {
    await expect(SettingsService.set(FLAG, value, null)).rejects.toMatchObject({ statusCode: 400 });
  });

  it.each([true, false])("set stores %p for the flag", async (value) => {
    const result = await SettingsService.set(FLAG, value, null);
    expect(result.value).toBe(value);
    expect(result.isDefault).toBe(false);
  });
});
