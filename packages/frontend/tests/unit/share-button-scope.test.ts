import { describe, expect, it, vi } from "vitest";
import { computed, defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";

vi.mock("~/composables/useStatisticsAccess", () => ({
  useStatisticsAccess: () => ({ canViewFullStatistics: computed(() => true), statisticsPublic: computed(() => true) }),
}));
vi.mock("~/stores/auth", () => ({
  useAuthStore: () => ({ isAuthenticated: false, isEditor: false, isAdmin: false, user: null, logout: vi.fn() }),
}));
vi.stubGlobal("useRoute", () => ({ path: "/" }));
vi.stubGlobal("useRouter", () => ({ push: vi.fn() }));
vi.stubGlobal("computed", computed);

import SheetLayout from "~/layouts/sheet.vue";
import HomeCopies from "~/components/pages/home/HomeCopies.vue";

const NuxtLink = defineComponent({
  name: "NuxtLink",
  props: { to: { type: String, default: "" } },
  setup: (props, { slots }) => () => h("a", { href: props.to }, slots.default?.()),
});
const ClientOnly = defineComponent({
  name: "ClientOnly",
  setup: (_p, { slots }) => () => h("div", slots.default?.()),
});
const UiShareButton = defineComponent({
  name: "UiShareButton",
  setup: () => () => h("button", { "data-testid": "share" }),
});

const stubs = {
  NuxtLink,
  ClientOnly,
  UiShareButton,
  UiCrest: true,
  UiColorModeToggle: true,
  AdminProfileMenu: true,
  HomeArrow: true,
};

describe("share button scope (FR-021)", () => {
  it("is not in the main site menu", () => {
    expect(mount(SheetLayout, { global: { stubs } }).find("[data-testid=share]").exists()).toBe(false);
  });

  it("is not in the home section links", () => {
    expect(mount(HomeCopies, { global: { stubs } }).find("[data-testid=share]").exists()).toBe(false);
  });

  it("is not in the admin layout source", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const source = readFileSync(join(__dirname, "../../src/layouts/admin.vue"), "utf8");
    expect(source).not.toMatch(/ShareButton/);
  });
});
