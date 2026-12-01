import { describe, expect, it } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { AppSettingKey, type AppSettingDTO } from "@ministrosfc/shared";
import SettingNumberField from "../SettingNumberField.vue";

const setting: AppSettingDTO = {
  key: AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES,
  type: "integer",
  value: 2,
  default: 2,
  min: 1,
  max: 4,
  isDefault: true,
  updatedAt: null,
};

const INVALID =
  "La cantidad mínima de partidos debe ser un número entero entre 1 y 4.";

function mountField(props: Partial<{ setting: AppSettingDTO; saving: boolean }> = {}) {
  return mount(SettingNumberField, { props: { setting, ...props } });
}

const saveButton = (w: ReturnType<typeof mountField>) => w.get('button[type="submit"]');

// The real UInput with type="number" emits a Number, not a string. The global
// stub emits strings, which hid a crash in the browser (spec 025 walkthrough).
const NumberEmittingInput = defineComponent({
  name: "UInput",
  props: { modelValue: { type: [String, Number], default: "" } },
  emits: ["update:modelValue"],
  setup(props, { emit, attrs }) {
    return () =>
      h("input", {
        ...attrs,
        type: "number",
        value: props.modelValue,
        onInput: (e: Event) => {
          const raw = (e.target as HTMLInputElement).value;
          emit("update:modelValue", raw === "" ? undefined : Number(raw));
        },
      });
  },
});

describe("SettingNumberField with a UInput that emits numbers", () => {
  const mountReal = () =>
    mount(SettingNumberField, {
      props: { setting },
      global: { components: { UInput: NumberEmittingInput } },
    });

  it("shows the validation message for an out-of-range number instead of crashing", async () => {
    const wrapper = mountReal();
    await wrapper.get("input").setValue("9");
    expect(wrapper.get('[role="alert"]').text()).toBe(INVALID);
    expect(saveButton(wrapper).attributes("disabled")).toBeDefined();
  });

  it("shows the validation message when the field is cleared (undefined)", async () => {
    const wrapper = mountReal();
    await wrapper.get("input").setValue("");
    expect(wrapper.get('[role="alert"]').text()).toBe(INVALID);
  });

  it("emits the integer for a valid number", async () => {
    const wrapper = mountReal();
    await wrapper.get("input").setValue("3");
    await wrapper.get("form").trigger("submit");
    expect(wrapper.emitted("save")).toEqual([[3]]);
  });
});

describe("SettingNumberField", () => {
  it("renders the Spanish label and the current value", () => {
    const wrapper = mountField();

    expect(wrapper.text()).toContain(
      "Cantidad mínima de partidos para que un jugador se considere activo",
    );
    expect((wrapper.get("input").element as HTMLInputElement).value).toBe("2");
  });

  it("keeps save disabled while the value is unchanged", () => {
    expect(saveButton(mountField()).attributes("disabled")).toBeDefined();
  });

  it("enables save and emits the integer for a valid new value", async () => {
    const wrapper = mountField();

    await wrapper.get("input").setValue("3");
    expect(saveButton(wrapper).attributes("disabled")).toBeUndefined();
    await wrapper.get("form").trigger("submit");

    expect(wrapper.emitted("save")).toEqual([[3]]);
    expect(wrapper.text()).not.toContain(INVALID);
  });

  it.each([[""], ["0"], ["5"], ["2.5"], ["abc"], ["-1"]])(
    "blocks %p with the Spanish validation message",
    async (raw) => {
      const wrapper = mountField();

      await wrapper.get("input").setValue(raw);

      expect(wrapper.get('[role="alert"]').text()).toBe(INVALID);
      expect(saveButton(wrapper).attributes("disabled")).toBeDefined();
      await wrapper.get("form").trigger("submit");
      expect(wrapper.emitted("save")).toBeUndefined();
    },
  );

  it("disables save while saving", async () => {
    const wrapper = mountField({ saving: true });
    await wrapper.get("input").setValue("3");
    expect(saveButton(wrapper).attributes("disabled")).toBeDefined();
  });

  it("follows the saved value when it changes from outside", async () => {
    const wrapper = mountField();
    await wrapper.setProps({ setting: { ...setting, value: 4, isDefault: false } });
    expect((wrapper.get("input").element as HTMLInputElement).value).toBe("4");
  });
});
