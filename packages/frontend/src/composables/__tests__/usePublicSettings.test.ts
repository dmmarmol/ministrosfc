import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import {
  AppSettingKey,
  SettingSection,
  type AppSettingDTO,
} from "@ministrosfc/shared";
import { usePublicSettings } from "../usePublicSettings";

const purgeStatistics = vi.hoisted(() => vi.fn());
vi.mock("~/utils/serviceWorker", () => ({ purgeStatistics }));

const apiMock = vi.fn();
const asyncDataKeys: string[] = [];
const asyncDataOptions: unknown[] = [];

/** Minimal `useAsyncData`: runs the handler, stores the result, is awaitable and never rejects. */
function useAsyncDataStub(key: string, handler: () => Promise<unknown>, options?: unknown) {
  asyncDataKeys.push(key);
  asyncDataOptions.push(options);
  const data = ref<unknown>(null);
  const error = ref<unknown>(null);
  const done = handler()
    .then((value) => {
      data.value = value;
    })
    .catch((cause) => {
      error.value = cause;
    });
  const result = { data, error };
  return Object.assign(done.then(() => result), result);
}

function minimum(value: number): AppSettingDTO {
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

function flag(value: boolean): AppSettingDTO {
  return {
    key: AppSettingKey.FEATURE_STATISTICS_PUBLIC,
    type: "boolean",
    section: SettingSection.FEATURE_FLAGS,
    value,
    default: true,
    isDefault: value,
    updatedAt: null,
  };
}

describe("usePublicSettings", () => {
  beforeEach(() => {
    apiMock.mockReset();
    asyncDataKeys.length = 0;
    asyncDataOptions.length = 0;
    vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
    vi.stubGlobal("useAsyncData", useAsyncDataStub);
  });

  it("reads the minimum games and the statistics flag from GET /api/v1/settings", async () => {
    apiMock.mockResolvedValue({ data: [minimum(3), flag(false)] });

    const settings = await usePublicSettings();

    expect(apiMock).toHaveBeenCalledWith("/api/v1/settings");
    expect(settings.minActiveGames.value).toBe(3);
    expect(settings.statisticsPublic.value).toBe(false);
  });

  it("returns the registry defaults before the response arrives", () => {
    apiMock.mockReturnValue(new Promise(() => {}));

    const settings = usePublicSettings();

    expect(settings.minActiveGames.value).toBe(2);
    expect(settings.statisticsPublic.value).toBe(true);
  });

  it("returns the registry defaults when the request fails, and the awaitable still resolves", async () => {
    apiMock.mockRejectedValue(new Error("network down"));

    const settings = await usePublicSettings();

    expect(settings.minActiveGames.value).toBe(2);
    expect(settings.statisticsPublic.value).toBe(true);
  });

  it("falls back to the defaults for a setting missing from the response", async () => {
    apiMock.mockResolvedValue({ data: [] });

    const settings = await usePublicSettings();

    expect(settings.minActiveGames.value).toBe(2);
    expect(settings.statisticsPublic.value).toBe(true);
  });

  it("answers isFeatureEnabled from the response, falling back to the registry default", async () => {
    apiMock.mockResolvedValue({ data: [flag(false)] });

    const settings = await usePublicSettings();

    expect(settings.isFeatureEnabled(AppSettingKey.FEATURE_STATISTICS_PUBLIC)).toBe(false);
  });

  it("isFeatureEnabled rejects a key that is not a feature flag", async () => {
    apiMock.mockResolvedValue({ data: [] });

    const settings = await usePublicSettings();

    expect(() => settings.isFeatureEnabled(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES)).toThrow();
  });

  it("defers duplicate requests instead of cancelling the first one", () => {
    apiMock.mockResolvedValue({ data: [] });

    usePublicSettings();

    expect(asyncDataOptions[0]).toEqual({ dedupe: "defer" });
  });

  it("uses one shared async-data key so several callers share one request", () => {
    apiMock.mockResolvedValue({ data: [] });

    usePublicSettings();
    usePublicSettings();

    expect(new Set(asyncDataKeys)).toEqual(new Set(["public-settings"]));
  });
});

describe("usePublicSettings and the stored statistics (spec 038)", () => {
  async function freshUsePublicSettings() {
    vi.resetModules();
    return (await import("../usePublicSettings")).usePublicSettings;
  }

  beforeEach(() => {
    apiMock.mockReset();
    purgeStatistics.mockClear();
    vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
    vi.stubGlobal("useAsyncData", useAsyncDataStub);
  });

  it("asks the service worker to forget stored statistics once they are no longer public", async () => {
    apiMock.mockResolvedValue({ data: [flag(false)] });
    const use = await freshUsePublicSettings();

    await use();
    await use();
    await nextTick();

    expect(purgeStatistics).toHaveBeenCalledTimes(1);
  });

  it("does nothing while the statistics are public", async () => {
    apiMock.mockResolvedValue({ data: [flag(true)] });
    const use = await freshUsePublicSettings();

    await use();

    expect(purgeStatistics).not.toHaveBeenCalled();
  });

  it("does nothing while the setting is unknown (request pending or failed)", async () => {
    apiMock.mockRejectedValue(new Error("network down"));
    const use = await freshUsePublicSettings();

    await use();

    expect(purgeStatistics).not.toHaveBeenCalled();
  });
});
