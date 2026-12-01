import { describe, expect, it } from "vitest";
import { defineComponent } from "vue";
import { mount } from "@vue/test-utils";
import { PlayerStatus, PlayerStatusMode } from "@ministrosfc/shared";
import PlayerStatusSelectionSelect from "../PlayerStatusSelectionSelect.vue";

const BadgeStub = defineComponent({
  name: "UiPlayerStatusBadge",
  props: { status: { type: String, default: "" } },
  template: '<span data-testid="status-badge">{{ status }}</span>',
});

function mountSelect(props: {
  status?: PlayerStatus;
  statusMode?: PlayerStatusMode;
}) {
  return mount(PlayerStatusSelectionSelect, {
    props,
    global: { stubs: { UiPlayerStatusBadge: BadgeStub } },
  });
}

describe("PlayerStatusSelectionSelect", () => {
  it("offers exactly Activo, Inactivo and Auto", () => {
    const wrapper = mountSelect({
      status: PlayerStatus.ACTIVE,
      statusMode: PlayerStatusMode.MANUAL,
    });

    // the select stub adds an empty placeholder option first
    const options = wrapper.findAll("option").filter((o) => o.attributes("value") !== "");
    expect(options.map((o) => o.text())).toEqual(["Activo", "Inactivo", "Auto"]);
    expect(options.map((o) => o.attributes("value"))).toEqual([
      "ACTIVE",
      "INACTIVE",
      "AUTO",
    ]);
  });

  it.each([
    [PlayerStatus.ACTIVE, PlayerStatusMode.MANUAL, "ACTIVE"],
    [PlayerStatus.INACTIVE, PlayerStatusMode.MANUAL, "INACTIVE"],
    [PlayerStatus.INACTIVE, PlayerStatusMode.AUTO, "AUTO"],
  ])("preselects the option for %s + %s", (status, statusMode, expected) => {
    const wrapper = mountSelect({ status, statusMode });
    expect((wrapper.get("select").element as HTMLSelectElement).value).toBe(expected);
  });

  it("emits a pinned status and MANUAL when Inactivo is chosen", async () => {
    const wrapper = mountSelect({
      status: PlayerStatus.ACTIVE,
      statusMode: PlayerStatusMode.AUTO,
    });

    await wrapper.get("select").setValue("INACTIVE");

    expect(wrapper.emitted("update:statusMode")?.[0]).toEqual([PlayerStatusMode.MANUAL]);
    expect(wrapper.emitted("update:status")?.[0]).toEqual([PlayerStatus.INACTIVE]);
  });

  it("emits AUTO without touching the status when Auto is chosen", async () => {
    const wrapper = mountSelect({
      status: PlayerStatus.ACTIVE,
      statusMode: PlayerStatusMode.MANUAL,
    });

    await wrapper.get("select").setValue("AUTO");

    expect(wrapper.emitted("update:statusMode")?.[0]).toEqual([PlayerStatusMode.AUTO]);
    expect(wrapper.emitted("update:status")).toBeUndefined();
  });

  it("shows the resulting status badge only while Auto is selected", async () => {
    const auto = mountSelect({
      status: PlayerStatus.INACTIVE,
      statusMode: PlayerStatusMode.AUTO,
    });
    expect(auto.get('[data-testid="status-badge"]').text()).toBe("INACTIVE");
    expect(auto.text()).toContain("El estado se calcula según los últimos partidos");

    const manual = mountSelect({
      status: PlayerStatus.INACTIVE,
      statusMode: PlayerStatusMode.MANUAL,
    });
    expect(manual.find('[data-testid="status-badge"]').exists()).toBe(false);
  });
});
