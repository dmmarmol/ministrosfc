import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";

const access = vi.hoisted(() => ({ canView: { value: true }, isPublic: { value: true } }));
vi.mock("~/composables/useStatisticsAccess", () => ({
  useStatisticsAccess: () => ({
    canViewFullStatistics: computed(() => access.canView.value),
    statisticsPublic: computed(() => access.isPublic.value),
  }),
}));

vi.stubGlobal("useRoute", () => ({ path: "/statistics/top-scorers" }));
vi.stubGlobal("computed", computed);

import StatisticsSubNav from "../StatisticsSubNav.vue";

const NuxtLink = defineComponent({
  name: "NuxtLink",
  props: { to: { type: String, default: "" } },
  setup: (props, { slots }) => () => h("a", { href: props.to }, slots.default?.()),
});
const UiShareButton = defineComponent({
  name: "UiShareButton",
  props: { title: { type: [String, Function], default: "" } },
  setup: () => () => h("button", { "data-testid": "share" }),
});

function render() {
  return mount(StatisticsSubNav, { global: { stubs: { NuxtLink, UiShareButton } } });
}

describe("StatisticsSubNav share button", () => {
  beforeEach(() => {
    access.canView.value = true;
    access.isPublic.value = true;
  });

  it("sits at the far right of the container that holds the tabs, after them", () => {
    const wrapper = render();
    const share = wrapper.get("[data-testid=share]");
    const container = share.element.parentElement!;

    expect(container.contains(wrapper.get("a").element)).toBe(true);
    expect(share.classes()).toContain("ml-auto");
    expect(share.classes()).toContain("shrink-0");
    expect(container.lastElementChild).toBe(share.element);
  });

  it("is hidden while statistics need sign-in", () => {
    access.isPublic.value = false;

    expect(render().find("[data-testid=share]").exists()).toBe(false);
  });

  it("keeps every tab link and the active state", () => {
    const wrapper = render();

    expect(wrapper.findAll("a").map((a) => a.attributes("href"))).toContain("/statistics");
    expect(wrapper.get("[aria-current=page]").text()).toBe("Goleadores");
  });
});
