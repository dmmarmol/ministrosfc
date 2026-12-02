import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { computed, defineComponent, h, ref, Suspense } from "vue";

const state = vi.hoisted(() => ({ game: null as unknown }));

vi.stubGlobal("computed", computed);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useRuntimeConfig", () => ({ public: { signupCtaEnabled: false } }));
vi.stubGlobal("useNuxtApp", () => ({ $api: vi.fn(async () => ({ data: [] })) }));
vi.stubGlobal("useAsyncData", async (key: string) => ({
  data: ref(key === "home-next-game" ? state.game : []),
  pending: ref(false),
}));
vi.mock("~/utils/nextGame", () => ({ fetchNextGame: vi.fn() }));

import Home from "../index.vue";

async function mountHome() {
  const w = mount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Home) }) }),
    {
      global: {
        stubs: {
          GameSheet: { template: '<section class="sheet-paper" data-testid="ticket" />' },
          HomeCopies: true,
          HomeArchive: true,
          UiSheetTitle: { template: "<h1><slot /></h1>" },
        },
      },
    },
  );
  await flushPromises();
  return w;
}

describe("home photo backdrop", () => {
  it("sits behind the empty state and turns only its text to photo ink", async () => {
    state.game = null;
    const w = await mountHome();
    const hero = w.get(".home-hero");
    expect(hero.find(".home-hero-empty").exists()).toBe(true);
    expect(hero.text()).toContain("Sin partido programado");
  });

  it("sits behind the ticket when a game is scheduled, without the empty-state text style", async () => {
    state.game = { id: "g1" };
    const w = await mountHome();
    const hero = w.get(".home-hero");
    expect(hero.find('[data-testid="ticket"]').exists()).toBe(true);
    expect(hero.find(".home-hero-empty").exists()).toBe(false);
  });

  it("keeps the section links and archive outside the backdrop", async () => {
    state.game = null;
    const w = await mountHome();
    const hero = w.get(".home-hero");
    expect(hero.find("home-copies-stub").exists()).toBe(false);
    expect(hero.find("home-archive-stub").exists()).toBe(false);
    expect(w.find("home-copies-stub").exists()).toBe(true);
  });
});
