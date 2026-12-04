import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref, type Ref } from "vue";
import { SettingsCookieKey } from "~/utils/settingsCookie";
import { InstallHint, InstallMode } from "~/utils/pwaInstall";

const DISMISSED_AT = SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT;
const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

let states: Map<string, Ref<unknown>>;
let stored: number | undefined;
const setCookie = vi.fn((key: SettingsCookieKey, value: number) => {
  stored = value;
  return true;
});

function useStateStub<T>(key: string, init: () => T) {
  if (!states.has(key)) states.set(key, ref(init()) as Ref<unknown>);
  return states.get(key) as Ref<T>;
}

vi.mock("~/composables/useSettingsCookies", () => ({
  useSettingsCookies: () => ({
    get: (key: SettingsCookieKey) => (key === DISMISSED_AT ? stored : undefined),
    set: setCookie,
    remove: vi.fn(),
  }),
}));

function fakePrompt(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
  };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome });
  return event;
}

function stubBrowser(userAgent: string, standalone = false, maxTouchPoints = 5) {
  vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: standalone && query === "(display-mode: standalone)",
  }));
}

async function load() {
  vi.resetModules();
  const { usePwaInstall } = await import("../usePwaInstall");
  return usePwaInstall();
}

describe("usePwaInstall", () => {
  beforeEach(() => {
    states = new Map();
    stored = undefined;
    setCookie.mockClear();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.stubGlobal("useState", useStateStub);
    stubBrowser(CHROME_ANDROID);
  });

  it("is hidden until the browser offers an install prompt", async () => {
    const pwa = await load();
    pwa.sync();
    expect(pwa.mode.value).toBe(InstallMode.NONE);
    expect(pwa.visible.value).toBe(false);
  });

  it("shows the banner once a prompt is captured, and keeps the browser from showing its own", async () => {
    const pwa = await load();
    pwa.sync();
    const event = fakePrompt();

    pwa.capturePrompt(event);

    expect(event.defaultPrevented).toBe(true);
    expect(pwa.mode.value).toBe(InstallMode.NATIVE);
    expect(pwa.visible.value).toBe(true);
  });

  it("opens the native dialog on install and hides the banner when accepted", async () => {
    const pwa = await load();
    pwa.sync();
    const event = fakePrompt("accepted");
    pwa.capturePrompt(event);

    await pwa.install();

    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(pwa.visible.value).toBe(false);
    expect(setCookie).not.toHaveBeenCalled();
  });

  it("treats cancelling the native dialog as a dismissal", async () => {
    const pwa = await load();
    pwa.sync();
    pwa.capturePrompt(fakePrompt("dismissed"));

    await pwa.install();

    expect(setCookie).toHaveBeenCalledWith(DISMISSED_AT, NOW);
    expect(pwa.visible.value).toBe(false);
  });

  it("uses a captured prompt only once", async () => {
    const pwa = await load();
    pwa.sync();
    const event = fakePrompt("dismissed");
    pwa.capturePrompt(event);

    await pwa.install();
    await pwa.install();

    expect(event.prompt).toHaveBeenCalledTimes(1);
  });

  it("does nothing on install when there is no prompt", async () => {
    const pwa = await load();
    await expect(pwa.install()).resolves.toBeUndefined();
    expect(setCookie).not.toHaveBeenCalled();
  });

  it("dismiss writes the current time to the settings cookie and hides the banner at once", async () => {
    const pwa = await load();
    pwa.sync();
    pwa.capturePrompt(fakePrompt());

    pwa.dismiss();

    expect(setCookie).toHaveBeenCalledWith(DISMISSED_AT, NOW);
    expect(pwa.visible.value).toBe(false);
  });

  it("stays hidden during the 15-day cooldown and reappears afterwards", async () => {
    stored = NOW - 14 * DAY;
    let pwa = await load();
    pwa.sync();
    pwa.capturePrompt(fakePrompt());
    expect(pwa.visible.value).toBe(false);

    states = new Map();
    stored = NOW - 16 * DAY;
    pwa = await load();
    pwa.sync();
    pwa.capturePrompt(fakePrompt());
    expect(pwa.visible.value).toBe(true);
  });

  it("shows the banner when the stored dismissal is in the future", async () => {
    stored = NOW + 3 * DAY;
    const pwa = await load();
    pwa.sync();
    pwa.capturePrompt(fakePrompt());
    expect(pwa.visible.value).toBe(true);
  });

  it("shows the iOS hint, without a prompt, on an iPhone", async () => {
    stubBrowser(IPHONE);
    const pwa = await load();
    pwa.sync();

    expect(pwa.mode.value).toBe(InstallMode.HINT);
    expect(pwa.hint.value).toBe(InstallHint.IOS);
    expect(pwa.visible.value).toBe(true);
  });

  it("is hidden in an installed (standalone) window, even with a prompt", async () => {
    stubBrowser(CHROME_ANDROID, true);
    const pwa = await load();
    pwa.sync();
    pwa.capturePrompt(fakePrompt());

    expect(pwa.visible.value).toBe(false);
  });

  it("hides the banner without a reload when the app gets installed", async () => {
    const pwa = await load();
    pwa.sync();
    pwa.capturePrompt(fakePrompt());
    expect(pwa.visible.value).toBe(true);

    pwa.markInstalled();

    expect(pwa.visible.value).toBe(false);
  });

  it("does not show again when another prompt arrives after installing", async () => {
    const pwa = await load();
    pwa.sync();
    pwa.markInstalled();
    pwa.capturePrompt(fakePrompt());

    expect(pwa.visible.value).toBe(false);
  });
});
