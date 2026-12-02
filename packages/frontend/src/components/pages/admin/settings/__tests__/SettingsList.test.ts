import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { ref } from "vue";
import {
  AppSettingKey,
  SettingSection,
  type AppSettingDTO,
} from "@ministrosfc/shared";

const mocks = vi.hoisted(() => ({
  toastAdd: vi.fn(),
  load: vi.fn(),
  save: vi.fn(),
}));
const settings = ref<AppSettingDTO[]>([]);
const loading = ref(false);
const error = ref<string | null>(null);

vi.mock("@nuxt/ui/composables", () => ({
  useToast: () => ({ add: mocks.toastAdd }),
}));
vi.mock("~/composables/admin/useAppSettings", () => ({
  useAppSettings: () => ({
    settings,
    loading,
    error,
    load: mocks.load,
    save: mocks.save,
  }),
}));

import SettingsList from "../SettingsList.vue";

const minGames: AppSettingDTO = {
  key: AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES,
  type: "integer",
  section: SettingSection.PLAYERS,
  value: 2,
  default: 2,
  min: 1,
  max: 4,
  isDefault: true,
  updatedAt: null,
};

const statisticsFlag: AppSettingDTO = {
  key: AppSettingKey.FEATURE_STATISTICS_PUBLIC,
  type: "boolean",
  section: SettingSection.FEATURE_FLAGS,
  value: true,
  default: true,
  isDefault: true,
  updatedAt: null,
};

describe("SettingsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    settings.value = [minGames];
    loading.value = false;
    error.value = null;
    mocks.load.mockResolvedValue(undefined);
  });

  it("loads on mount and renders one field per setting", async () => {
    const wrapper = mount(SettingsList);
    await flushPromises();

    expect(mocks.load).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll("form")).toHaveLength(1);
    expect(wrapper.text()).toContain("Cantidad mínima de partidos para que un jugador se considere activo");
  });

  it("saves, then shows the Spanish success notification", async () => {
    mocks.save.mockResolvedValue({ recalculated: { toActive: 0, toInactive: 1 } });
    const wrapper = mount(SettingsList);
    await flushPromises();

    await wrapper.get("input").setValue("3");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(mocks.save).toHaveBeenCalledWith(AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES, 3);
    expect(mocks.toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Configuración guardada", color: "success" }),
    );
  });

  it("shows the Spanish error notification and keeps the previous value when saving fails", async () => {
    mocks.save.mockRejectedValue(new Error("boom"));
    const wrapper = mount(SettingsList);
    await flushPromises();

    await wrapper.get("input").setValue("3");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(mocks.toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ title: "No se pudo guardar la configuración.", color: "error" }),
    );
    // the stored setting did not change, so the field still reflects it after a reset
    expect(settings.value[0]!.value).toBe(2);
  });

  it("shows a Spanish message when the settings cannot be loaded", async () => {
    settings.value = [];
    mocks.load.mockRejectedValue(new Error("offline"));
    const wrapper = mount(SettingsList);
    await flushPromises();

    expect(wrapper.text()).toContain("No se pudo cargar la configuración.");
    expect(wrapper.findAll("form")).toHaveLength(0);
  });

  describe("sections", () => {
    beforeEach(() => {
      settings.value = [minGames, statisticsFlag];
    });

    it("groups settings under the Jugadores and Feature flags headings", async () => {
      const wrapper = mount(SettingsList);
      await flushPromises();

      const headings = wrapper.findAll("h3").map((h) => h.text());
      expect(headings).toEqual(["Jugadores", "Feature flags"]);
    });

    it("renders the flag as a toggle and the minimum as the number field", async () => {
      const wrapper = mount(SettingsList);
      await flushPromises();

      expect(wrapper.findAll('[role="switch"]')).toHaveLength(1);
      expect(wrapper.findAll('input[type="number"]')).toHaveLength(1);
    });

    it("saves the flag as a boolean and shows the success toast without the recalculation note", async () => {
      mocks.save.mockResolvedValue({});
      const wrapper = mount(SettingsList);
      await flushPromises();

      await wrapper.get('[role="switch"]').trigger("click");
      await flushPromises();

      expect(mocks.save).toHaveBeenCalledWith(AppSettingKey.FEATURE_STATISTICS_PUBLIC, false);
      expect(mocks.toastAdd).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Configuración guardada",
          description: undefined,
          color: "success",
        }),
      );
    });

    it("keeps the sections in the same order even when the API returns the flag first", async () => {
      settings.value = [statisticsFlag, minGames];
      const wrapper = mount(SettingsList);
      await flushPromises();

      expect(wrapper.findAll("h3").map((h) => h.text())).toEqual(["Jugadores", "Feature flags"]);
    });

    it("omits a section heading when it has no settings", async () => {
      settings.value = [statisticsFlag];
      const wrapper = mount(SettingsList);
      await flushPromises();

      expect(wrapper.findAll("h3").map((h) => h.text())).toEqual(["Feature flags"]);
    });
  });
});
