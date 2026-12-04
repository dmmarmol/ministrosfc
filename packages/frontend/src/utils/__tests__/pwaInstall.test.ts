import { afterEach, describe, expect, it, vi } from "vitest";
import {
  INSTALL_BANNER_COOLDOWN_MS,
  InstallHint,
  InstallMode,
  getInstallHint,
  getInstallMode,
  isCoolingDown,
  isStandalone,
} from "../pwaInstall";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const IPAD_AS_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
const MAC_SAFARI = IPAD_AS_MAC;
const FIREFOX_ANDROID = "Mozilla/5.0 (Android 14; Mobile; rv:125.0) Gecko/125.0 Firefox/125.0";
const FIREFOX_DESKTOP =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:125.0) Gecko/20100101 Firefox/125.0";
const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

describe("INSTALL_BANNER_COOLDOWN_MS", () => {
  it("is 15 days", () => {
    expect(INSTALL_BANNER_COOLDOWN_MS).toBe(15 * DAY);
  });
});

describe("isCoolingDown", () => {
  it("is false when the banner was never dismissed", () => {
    expect(isCoolingDown(undefined, NOW)).toBe(false);
  });

  it("is true right after a dismissal and up to 15 days", () => {
    expect(isCoolingDown(NOW, NOW)).toBe(true);
    expect(isCoolingDown(NOW - 14 * DAY, NOW)).toBe(true);
    expect(isCoolingDown(NOW - 15 * DAY + 1, NOW)).toBe(true);
  });

  it("is false once 15 days have passed", () => {
    expect(isCoolingDown(NOW - 15 * DAY, NOW)).toBe(false);
    expect(isCoolingDown(NOW - 16 * DAY, NOW)).toBe(false);
  });

  it("treats a dismissal in the future as not dismissed", () => {
    expect(isCoolingDown(NOW + 1, NOW)).toBe(false);
    expect(isCoolingDown(NOW + 30 * DAY, NOW)).toBe(false);
  });
});

describe("isStandalone", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is true when the display mode is standalone", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(display-mode: standalone)",
    }));
    expect(isStandalone()).toBe(true);
  });

  it("is true for iOS home screen apps (navigator.standalone)", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("navigator", { standalone: true });
    expect(isStandalone()).toBe(true);
  });

  it("is false in a normal browser tab", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("navigator", {});
    expect(isStandalone()).toBe(false);
  });
});

describe("getInstallMode", () => {
  const base = { hasPrompt: false, userAgent: CHROME_ANDROID, maxTouchPoints: 5, standalone: false };

  it("is native when the browser offered an install prompt", () => {
    expect(getInstallMode({ ...base, hasPrompt: true })).toBe(InstallMode.NATIVE);
  });

  it("is hint on iPhone, iPad and iPadOS reporting a Mac user agent", () => {
    expect(getInstallMode({ ...base, userAgent: IPHONE })).toBe(InstallMode.HINT);
    expect(getInstallMode({ ...base, userAgent: IPAD_AS_MAC, maxTouchPoints: 5 })).toBe(
      InstallMode.HINT,
    );
  });

  it("is hint on Firefox for Android", () => {
    expect(getInstallMode({ ...base, userAgent: FIREFOX_ANDROID })).toBe(InstallMode.HINT);
  });

  it("is none on desktop Safari and desktop Firefox", () => {
    expect(getInstallMode({ ...base, userAgent: MAC_SAFARI, maxTouchPoints: 0 })).toBe(
      InstallMode.NONE,
    );
    expect(getInstallMode({ ...base, userAgent: FIREFOX_DESKTOP, maxTouchPoints: 0 })).toBe(
      InstallMode.NONE,
    );
  });

  it("is none on Chromium that never offered a prompt", () => {
    expect(getInstallMode(base)).toBe(InstallMode.NONE);
  });

  it("is none when the app already runs installed, even with a prompt", () => {
    expect(getInstallMode({ ...base, hasPrompt: true, standalone: true })).toBe(InstallMode.NONE);
    expect(getInstallMode({ ...base, userAgent: IPHONE, standalone: true })).toBe(InstallMode.NONE);
  });
});

describe("getInstallHint", () => {
  it("names the platform of the hint", () => {
    expect(getInstallHint(IPHONE, 5)).toBe(InstallHint.IOS);
    expect(getInstallHint(IPAD_AS_MAC, 5)).toBe(InstallHint.IOS);
    expect(getInstallHint(FIREFOX_ANDROID, 5)).toBe(InstallHint.ANDROID_FIREFOX);
  });

  it("is null where no hint applies", () => {
    expect(getInstallHint(CHROME_ANDROID, 5)).toBeNull();
    expect(getInstallHint(MAC_SAFARI, 0)).toBeNull();
    expect(getInstallHint("", 0)).toBeNull();
  });
});
