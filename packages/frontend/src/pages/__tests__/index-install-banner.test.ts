import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { computed, defineComponent, h, ref, Suspense } from "vue";

vi.stubGlobal("computed", computed);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useRuntimeConfig", () => ({ public: { signupCtaEnabled: false } }));
vi.stubGlobal("useNuxtApp", () => ({ $api: vi.fn(async () => ({ data: [] })) }));
vi.stubGlobal("useAsyncData", async () => ({ data: ref([]), pending: ref(false) }));
vi.mock("~/utils/nextGame", () => ({ fetchNextGame: vi.fn() }));

import Home from "../index.vue";

describe("install banner on the pages (spec 038)", () => {
  it("is part of the home page", async () => {
    const wrapper = mount(
      defineComponent({ render: () => h(Suspense, null, { default: () => h(Home) }) }),
      {
        global: {
          stubs: {
            GameSheet: true,
            HomeCopies: true,
            HomeArchive: true,
            UiSheetTitle: { template: "<h1><slot /></h1>" },
            UiInstallBanner: { template: '<div data-testid="install-banner-stub" />' },
          },
        },
      },
    );
    await flushPromises();

    expect(wrapper.find('[data-testid="install-banner-stub"]').exists()).toBe(true);
  });

  it("is only on the home page, not on other public pages", () => {
    const pages = join(__dirname, "..");
    for (const page of ["schedule.vue", "roster.vue"]) {
      expect(readFileSync(join(pages, page), "utf8")).not.toContain("UiInstallBanner");
    }
  });
});
