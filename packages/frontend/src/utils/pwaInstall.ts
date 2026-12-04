/**
 * Pure helpers for the install banner (spec 038): the 15-day cooldown, whether the app already
 * runs installed, and which kind of install help the visitor's browser can get. Nothing here
 * touches Vue or storage; `usePwaInstall` wires it to the settings cookie and the browser events.
 */

/** The banner stays hidden for 15 days after the visitor dismisses it. */
export const INSTALL_BANNER_COOLDOWN_MS = 15 * 24 * 60 * 60 * 1000;

/** How the visitor can install: with the browser's own dialog, by a hint, or not at all. */
export enum InstallMode {
  NATIVE = "native",
  HINT = "hint",
  NONE = "none",
}

/** Which "Add to Home Screen" instructions to show when the mode is `hint`. */
export enum InstallHint {
  IOS = "ios",
  ANDROID_FIREFOX = "androidFirefox",
}

/**
 * True while a dismissal is less than 15 days old. A missing value, a value 15 days old or older,
 * and a value in the future (clock change, edited cookie) all mean "not dismissed".
 */
export function isCoolingDown(
  dismissedAt: number | undefined,
  now: number,
): boolean {
  if (dismissedAt === undefined) return false;
  const elapsed = now - dismissedAt;
  return elapsed >= 0 && elapsed < INSTALL_BANNER_COOLDOWN_MS;
}

/** True when the page runs as an installed app (display mode standalone, or iOS home screen). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const displayMode =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone =
    typeof navigator !== "undefined" &&
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return displayMode || iosStandalone;
}

/** The platform a hint applies to, or null where there is none (desktop, unknown browsers). */
export function getInstallHint(
  userAgent: string,
  maxTouchPoints: number,
): InstallHint | null {
  if (/iPhone|iPad|iPod/.test(userAgent)) return InstallHint.IOS;
  // iPadOS 13+ reports a Mac user agent; a touch screen tells it apart from a real Mac.
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return InstallHint.IOS;
  if (/Android/.test(userAgent) && /Firefox|Fennec/.test(userAgent)) {
    return InstallHint.ANDROID_FIREFOX;
  }
  return null;
}

export interface InstallModeInput {
  /** The browser fired `beforeinstallprompt` and the event is still usable. */
  hasPrompt: boolean;
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
}

export function getInstallMode(input: InstallModeInput): InstallMode {
  if (input.standalone) return InstallMode.NONE;
  if (input.hasPrompt) return InstallMode.NATIVE;
  return getInstallHint(input.userAgent, input.maxTouchPoints)
    ? InstallMode.HINT
    : InstallMode.NONE;
}
