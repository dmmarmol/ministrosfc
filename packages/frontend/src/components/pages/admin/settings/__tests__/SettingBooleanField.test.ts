import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import {
  AppSettingKey,
  SettingSection,
  type BooleanAppSettingDTO,
} from "@ministrosfc/shared";
import SettingBooleanField from "../SettingBooleanField.vue";

const flag: BooleanAppSettingDTO = {
  key: AppSettingKey.FEATURE_STATISTICS_PUBLIC,
  type: "boolean",
  section: SettingSection.FEATURE_FLAGS,
  value: true,
  default: true,
  isDefault: true,
  updatedAt: null,
};

function mountField(props: Partial<{ setting: BooleanAppSettingDTO; saving: boolean }> = {}) {
  return mount(SettingBooleanField, { props: { setting: flag, ...props } });
}

describe("SettingBooleanField", () => {
  it("shows the flag label and a Spanish description", () => {
    const wrapper = mountField();

    expect(wrapper.text()).toContain("Hacer públicas las estadísticas");
    expect(wrapper.text()).toContain("sin iniciar sesión");
  });

  it("reflects the current value on the switch", () => {
    expect(mountField().get('[role="switch"]').attributes("aria-checked")).toBe("true");
    expect(
      mountField({ setting: { ...flag, value: false } })
        .get('[role="switch"]')
        .attributes("aria-checked"),
    ).toBe("false");
  });

  it("emits save with the new boolean when toggled", async () => {
    const wrapper = mountField();

    await wrapper.get('[role="switch"]').trigger("click");

    expect(wrapper.emitted("save")?.[0]).toEqual([false]);
  });

  it("disables the switch while saving and emits nothing", async () => {
    const wrapper = mountField({ saving: true });

    const toggle = wrapper.get('[role="switch"]');
    expect(toggle.attributes("disabled")).toBeDefined();
    await toggle.trigger("click");
    expect(wrapper.emitted("save")).toBeUndefined();
  });
});
