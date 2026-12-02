import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { reactive } from "vue";
import GameScoreFields from "../GameScoreFields.vue";

function mountFields(initial: { homeTeamScore?: number | null; awayTeamScore?: number | null } = {}) {
  const form = reactive({ homeTeamScore: null as number | null, awayTeamScore: null as number | null, ...initial });
  const wrapper = mount(GameScoreFields, { props: { form } });
  return { wrapper, form };
}

type Wrapper = ReturnType<typeof mountFields>["wrapper"];
const home = (w: Wrapper) => w.get("#homeTeamScore");
const away = (w: Wrapper) => w.get("#awayTeamScore");

describe("GameScoreFields", () => {
  it("renders the two labeled inputs", () => {
    const { wrapper } = mountFields();
    expect(wrapper.text()).toContain("Goles de Ministros");
    expect(wrapper.text()).toContain("Goles del rival");
    expect(wrapper.find("#homeTeamScore").exists()).toBe(true);
    expect(wrapper.find("#awayTeamScore").exists()).toBe(true);
  });

  it("shows the stored values", () => {
    const { wrapper } = mountFields({ homeTeamScore: 3, awayTeamScore: 1 });
    expect((home(wrapper).element as HTMLInputElement).value).toBe("3");
    expect((away(wrapper).element as HTMLInputElement).value).toBe("1");
  });

  it("writes whole numbers from 0 up to the form, and null when empty", async () => {
    const { wrapper, form } = mountFields();
    await home(wrapper).setValue("3");
    await away(wrapper).setValue("0");
    expect(form.homeTeamScore).toBe(3);
    expect(form.awayTeamScore).toBe(0);
    await home(wrapper).setValue("");
    expect(form.homeTeamScore).toBeNull();
    expect(wrapper.text()).not.toContain("número entero");
  });

  it.each(["-1", "1.5", "abc"])("rejects %s with a message and marks the value invalid", async (value) => {
    const { wrapper, form } = mountFields();
    await home(wrapper).setValue(value);
    expect(wrapper.text()).toContain("Ingresá un número entero de 0 o más.");
    expect(Number.isNaN(form.homeTeamScore)).toBe(true);
  });

  it("clears the message once the value is valid again", async () => {
    const { wrapper, form } = mountFields();
    await away(wrapper).setValue("x");
    await away(wrapper).setValue("2");
    expect(wrapper.text()).not.toContain("número entero");
    expect(form.awayTeamScore).toBe(2);
  });
});
