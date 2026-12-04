import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick, ref, type Ref } from "vue";
import { SettingsCookieKey } from "~/utils/settingsCookie";

/**
 * The banner with the real `usePwaInstall`: only the browser (user agent, install events) and the
 * settings cookie are faked, so the 15-day cooldown, dismissal and "already installed" rules are
 * checked from the visitor's side.
 */
const DISMISSED_AT = SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT;
const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const FIREFOX_ANDROID = "Mozilla/5.0 (Android 14; Mobile; rv:125.0) Gecko/125.0 Firefox/125.0";

let states: Map<string, Ref<unknown>>;
const stored = ref<number | undefined>(undefined);
const setCookie = vi.fn((_key: SettingsCookieKey, value: number) => {
  stored.value = value;
  return true;
});

function useStateStub<T>(key: string, init: () => T) {
  if (!states.has(key)) states.set(key, ref(init()) as Ref<unknown>);
  return states.get(key) as Ref<T>;
}

vi.mock("~/composables/useSettingsCookies", () => ({
  useSettingsCookies: () => ({
    get: (key: SettingsCookieKey) => (key === DISMISSED_AT ? stored.value : undefined),
    set: setCookie,
    remove: vi.fn(),
  }),
}));

function fakePrompt() {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome: "accepted" });
  return event;
}

function stubBrowser(userAgent: string, standalone = false) {
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints: 5 });
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: standalone && query === "(display-mode: standalone)",
  }));
}

const wrappers: VueWrapper[] = [];
async function mountBanner(options: { prompt?: boolean } = { prompt: true }) {
  vi.resetModules();
  const { usePwaInstall } = await import("~/composables/usePwaInstall");
  const { default: InstallBanner } = await import("../InstallBanner.vue");
  const pwa = usePwaInstall();
  pwa.sync();
  if (options.prompt) pwa.capturePrompt(fakePrompt());
  const wrapper = mount(InstallBanner);
  wrappers.push(wrapper);
  return { wrapper, pwa };
}
const shown = (w: VueWrapper) => w.find('[role="alert"]').exists();

describe("UiInstallBanner flow", () => {
  beforeEach(() => {
    states = new Map();
    stored.value = undefined;
    setCookie.mockClear();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.stubGlobal("useState", useStateStub);
    stubBrowser(CHROME_ANDROID);
  });
  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    vi.useRealTimers();
  });

  describe("15-day cooldown", () => {
    it("is shown to a visitor who never dismissed it", async () => {
      expect(shown((await mountBanner()).wrapper)).toBe(true);
    });

    it("remembers the dismissal with the current time and hides at once", async () => {
      const { wrapper } = await mountBanner();

      await wrapper.get('[data-slot="close"]').trigger("click");

      expect(setCookie).toHaveBeenCalledWith(DISMISSED_AT, NOW);
      expect(shown(wrapper)).toBe(false);
    });

    it("stays hidden 14 days after a dismissal", async () => {
      stored.value = NOW - 14 * DAY;
      expect(shown((await mountBanner()).wrapper)).toBe(false);
    });

    it("comes back 16 days after a dismissal", async () => {
      stored.value = NOW - 16 * DAY;
      expect(shown((await mountBanner()).wrapper)).toBe(true);
    });

    it("treats a dismissal in the future as not dismissed", async () => {
      stored.value = NOW + 5 * DAY;
      expect(shown((await mountBanner()).wrapper)).toBe(true);
    });
  });

  describe("already installed", () => {
    it("is not shown inside the installed app, even with no dismissal", async () => {
      stubBrowser(CHROME_ANDROID, true);
      expect(shown((await mountBanner()).wrapper)).toBe(false);
    });

    it("disappears without a reload when the install completes", async () => {
      const { wrapper, pwa } = await mountBanner();
      expect(shown(wrapper)).toBe(true);

      pwa.markInstalled();
      await nextTick();

      expect(shown(wrapper)).toBe(false);
    });

    it("does not come back when another install prompt arrives afterwards", async () => {
      const { wrapper, pwa } = await mountBanner();
      pwa.markInstalled();
      pwa.capturePrompt(fakePrompt());
      await nextTick();

      expect(shown(wrapper)).toBe(false);
    });
  });

  describe("hint for browsers without an install prompt", () => {
    it("shows iOS instructions and no Install button on an iPhone", async () => {
      stubBrowser(IPHONE);
      const { wrapper } = await mountBanner({ prompt: false });

      expect(shown(wrapper)).toBe(true);
      expect(wrapper.text()).toContain("Agregá Ministros FC a tu pantalla de inicio");
      expect(wrapper.text()).toContain("Agregar a inicio");
      expect(wrapper.find('[data-slot="action"]').exists()).toBe(false);
    });

    it("shows menu instructions on Firefox for Android", async () => {
      stubBrowser(FIREFOX_ANDROID);
      const { wrapper } = await mountBanner({ prompt: false });

      expect(wrapper.text()).toContain("Abrí el menú del navegador");
      expect(wrapper.find('[data-slot="action"]').exists()).toBe(false);
    });

    it("applies the same 15-day cooldown", async () => {
      stubBrowser(IPHONE);
      const { wrapper } = await mountBanner({ prompt: false });

      await wrapper.get('[data-slot="close"]').trigger("click");

      expect(setCookie).toHaveBeenCalledWith(DISMISSED_AT, NOW);
      expect(shown(wrapper)).toBe(false);
    });

    it("shows nothing on a browser that can neither prompt nor add to the home screen", async () => {
      expect(shown((await mountBanner({ prompt: false })).wrapper)).toBe(false);
    });
  });
});
