/**
 * Spec 028 (US4): navigation to statistics follows the "Hacer públicas las estadísticas"
 * flag. While full statistics are available (signed in, or public) the main
 * link goes to the overview and the sub-navigation lists every section; while
 * they are not, visitors keep the reduced experience.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";

const canView = ref(true);

vi.mock("~/composables/useStatisticsAccess", () => ({
  useStatisticsAccess: () => ({ canViewFullStatistics: computed(() => canView.value) }),
}));
vi.mock("~/stores/auth", () => ({
  useAuthStore: () => ({ isAuthenticated: false, isEditor: false, logout: vi.fn() }),
}));

vi.stubGlobal("useRoute", () => ({ path: "/statistics" }));
vi.stubGlobal("computed", computed);

import SheetLayout from "~/layouts/sheet.vue";
import StatisticsSubNav from "~/components/pages/statistics/StatisticsSubNav.vue";

const NuxtLink = defineComponent({
  name: "NuxtLink",
  props: { to: { type: String, default: "" } },
  setup: (props, { slots }) => () => h("a", { href: props.to }, slots.default?.()),
});
const ClientOnly = defineComponent({
  name: "ClientOnly",
  setup: (_p, { slots }) => () => h("div", slots.default?.()),
});

const stubs = { NuxtLink, ClientOnly, UiCrest: true, UiColorModeToggle: true, AdminProfileMenu: true };
const hrefs = (wrapper: ReturnType<typeof mount>) => wrapper.findAll("a").map((a) => a.attributes("href"));

describe("statistics navigation follows the flag", () => {
  beforeEach(() => {
    canView.value = true;
  });

  describe("main navigation (sheet layout)", () => {
    it("links Estadísticas to the overview while full statistics are available", () => {
      const wrapper = mount(SheetLayout, { global: { stubs } });

      expect(hrefs(wrapper)).toContain("/statistics");
      expect(hrefs(wrapper)).not.toContain("/statistics/top-scorers");
    });

    it("links Estadísticas to top scorers while statistics are restricted", () => {
      canView.value = false;
      const wrapper = mount(SheetLayout, { global: { stubs } });

      expect(hrefs(wrapper)).toContain("/statistics/top-scorers");
      expect(hrefs(wrapper)).not.toContain("/statistics");
    });
  });

  describe("statistics sub-navigation", () => {
    const labels = (wrapper: ReturnType<typeof mount>) => wrapper.findAll("a").map((a) => a.text());

    it("lists every section while full statistics are available", () => {
      const wrapper = mount(StatisticsSubNav, { global: { stubs: { NuxtLink } } });

      expect(labels(wrapper)).toEqual([
        "General",
        "Goleadores",
        "Jugadores",
        "Rivales",
        "Por año",
        "Por torneo",
      ]);
    });

    it("lists only the general and top-scorers sections while restricted", () => {
      canView.value = false;
      const wrapper = mount(StatisticsSubNav, { global: { stubs: { NuxtLink } } });

      expect(labels(wrapper)).toEqual(["General", "Goleadores"]);
    });
  });
});
