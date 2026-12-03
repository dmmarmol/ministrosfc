import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppSettingKey,
  SettingSection,
  type AppSettingDTO,
} from "@ministrosfc/shared";
import { useAppSettings } from "../admin/useAppSettings";

const apiMock = vi.fn();

function setting(value: number): AppSettingDTO {
  return {
    key: AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES,
    type: "integer",
    section: SettingSection.PLAYERS,
    value,
    default: 2,
    min: 1,
    max: 4,
    isDefault: value === 2,
    updatedAt: null,
  };
}

describe("useAppSettings", () => {
  beforeEach(() => {
    apiMock.mockReset();
    vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
  });

  it("loads the settings from GET /api/v1/settings", async () => {
    apiMock.mockResolvedValue({ data: [setting(2)] });
    const { settings, loading, load } = useAppSettings();

    const pending = load();
    expect(loading.value).toBe(true);
    await pending;

    expect(apiMock).toHaveBeenCalledWith("/api/v1/settings");
    expect(settings.value).toEqual([setting(2)]);
    expect(loading.value).toBe(false);
  });

  it("saves with PATCH and refetches before resolving", async () => {
    apiMock
      .mockResolvedValueOnce({
        data: { key: "players.minActiveGames", value: 3, isDefault: false, updatedAt: "x" },
        recalculated: { toActive: 0, toInactive: 2 },
      })
      .mockResolvedValueOnce({ data: [setting(3)] });
    const { settings, save } = useAppSettings();

    const result = await save(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES, 3);

    expect(apiMock).toHaveBeenNthCalledWith(
      1,
      "/api/v1/settings/players.minActiveGames",
      { method: "PATCH", body: { value: 3 } },
    );
    expect(apiMock).toHaveBeenNthCalledWith(2, "/api/v1/settings");
    expect(settings.value[0]!.value).toBe(3);
    expect(result.recalculated).toEqual({ toActive: 0, toInactive: 2 });
  });

  it("saves a boolean flag with PATCH and refetches", async () => {
    const flag: AppSettingDTO = {
      key: AppSettingKey.FEATURE_STATISTICS_PUBLIC,
      type: "boolean",
      section: SettingSection.FEATURE_FLAGS,
      value: false,
      default: true,
      isDefault: false,
      updatedAt: "x",
    };
    apiMock
      .mockResolvedValueOnce({
        data: { key: "features.statisticsPublic", value: false, isDefault: false, updatedAt: "x" },
      })
      .mockResolvedValueOnce({ data: [flag] });
    const { settings, save } = useAppSettings();

    await save(AppSettingKey.FEATURE_STATISTICS_PUBLIC, false);

    expect(apiMock).toHaveBeenNthCalledWith(
      1,
      "/api/v1/settings/features.statisticsPublic",
      { method: "PATCH", body: { value: false } },
    );
    expect(settings.value[0]!.value).toBe(false);
  });

  it("keeps the previous values and rethrows when the save fails", async () => {
    apiMock.mockResolvedValueOnce({ data: [setting(2)] });
    const { settings, load, save, error } = useAppSettings();
    await load();

    apiMock.mockRejectedValueOnce(new Error("boom"));
    await expect(save(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES, 3)).rejects.toThrow("boom");

    expect(settings.value[0]!.value).toBe(2);
    expect(error.value).toBe("boom");
    expect(apiMock).toHaveBeenCalledTimes(2); // no refetch after a failed save
  });

  it("exposes the failure when loading fails", async () => {
    apiMock.mockRejectedValueOnce(new Error("offline"));
    const { load, error, loading } = useAppSettings();

    await expect(load()).rejects.toThrow("offline");

    expect(error.value).toBe("offline");
    expect(loading.value).toBe(false);
  });
});
