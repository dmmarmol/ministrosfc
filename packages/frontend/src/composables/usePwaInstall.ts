import { computed } from "vue";
import { useSettingsCookies } from "~/composables/useSettingsCookies";
import {
  InstallMode,
  getInstallHint,
  getInstallMode,
  isCoolingDown,
  isStandalone,
} from "~/utils/pwaInstall";
import { SettingsCookieKey } from "~/utils/settingsCookie";

/** The non-standard event Chromium fires when the site can be installed. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * State of the install banner (spec 038), shared by every component.
 *
 * - `capturePrompt` / `markInstalled` / `sync` are called by `plugins/pwa.client.ts`, which
 *   listens early (the browser fires `beforeinstallprompt` once, possibly before any component
 *   mounts).
 * - `visible` is true only when the visitor can install (native prompt, or a hint on iOS and
 *   Firefox for Android), the app is not already installed and no dismissal is younger than
 *   15 days. The dismissal time lives in the settings cookie (`useSettingsCookies`).
 * - `install()` opens the native dialog; cancelling it counts as a dismissal.
 */
export function usePwaInstall() {
  const cookies = useSettingsCookies();

  const prompt = useState<BeforeInstallPromptEvent | null>(
    "pwa-install-prompt",
    () => null,
  );
  const installed = useState("pwa-installed", () => false);
  const standalone = useState("pwa-standalone", () => false);
  const dismissedInThisView = useState("pwa-install-dismissed", () => false);
  const environment = useState("pwa-environment", () => ({
    userAgent: "",
    maxTouchPoints: 0,
  }));

  const mode = computed(() =>
    getInstallMode({
      hasPrompt: prompt.value !== null,
      userAgent: environment.value.userAgent,
      maxTouchPoints: environment.value.maxTouchPoints,
      standalone: standalone.value || installed.value,
    }),
  );

  const hint = computed(() =>
    getInstallHint(
      environment.value.userAgent,
      environment.value.maxTouchPoints,
    ),
  );

  const visible = computed(
    () =>
      mode.value !== InstallMode.NONE &&
      !dismissedInThisView.value &&
      !isCoolingDown(
        cookies.get(SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT),
        Date.now(),
      ),
  );

  /** Reads what only the browser knows: user agent, touch points, installed window. */
  function sync(): void {
    if (typeof navigator === "undefined") return;
    environment.value = {
      userAgent: navigator.userAgent ?? "",
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
    };
    standalone.value = isStandalone();
  }

  function capturePrompt(event: Event): void {
    // Keep the browser's own mini-infobar away: the banner is the only invitation.
    event.preventDefault();
    prompt.value = event as BeforeInstallPromptEvent;
  }

  function markInstalled(): void {
    installed.value = true;
    prompt.value = null;
  }

  function dismiss(): void {
    dismissedInThisView.value = true;
    cookies.set(SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT, Date.now());
  }

  async function install(): Promise<void> {
    const event = prompt.value;
    if (!event) return;
    // The browser allows one prompt per event.
    prompt.value = null;
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") {
      installed.value = true;
    } else {
      dismiss();
    }
  }

  return {
    mode,
    hint,
    visible,
    sync,
    capturePrompt,
    markInstalled,
    dismiss,
    install,
  };
}
