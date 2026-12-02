import {
  SETTINGS_COOKIE_MAX_AGE,
  SETTINGS_COOKIE_NAME,
  SETTINGS_COOKIE_VALIDATORS,
  isSettingsCookieKey,
  parseSettingsCookie,
  serializeSettingsCookie,
  type SettingsCookieKey,
  type SettingsCookieState,
  type SettingsCookieValues,
} from "~/utils/settingsCookie";

/**
 * Typed access to the visitor preferences cookie `mfc-settings`, one JSON
 * object holding every preference (docs/guides/SETTINGS_COOKIE.md).
 *
 * - `get(key)` returns the stored value, or `undefined` when never set.
 * - `set(key, value)` returns `false` and writes nothing when the key or the
 *   value is not one the contract declares (the types stop it at compile time,
 *   the validators at run time); `true` means the value was accepted. Saving
 *   to the browser is best effort: if cookies are blocked the value still
 *   applies for the current page view and nothing throws.
 * - `remove(key)` deletes one key and clears the cookie when none remain.
 *
 * Reads and writes go through parse → merge → stringify, so one preference
 * never erases another, and a corrupted cookie is ignored then rebuilt.
 * State lives in `useState`, shared by every component, and is first filled
 * from the request cookie, so the server render already knows the saved
 * choices (no flash of something the visitor dismissed).
 */
export function useSettingsCookies() {
  // The default `decode` JSON-parses and `encode` stringifies objects: identity
  // URI codecs keep the value a string so parsing and validation stay ours.
  const cookie = useCookie<string | null>(SETTINGS_COOKIE_NAME, {
    path: "/",
    sameSite: "lax",
    maxAge: SETTINGS_COOKIE_MAX_AGE,
    secure: typeof location !== "undefined" ? location.protocol === "https:" : undefined,
    default: () => null,
    encode: (value: string) => encodeURIComponent(value),
    decode: (value: string) => decodeURIComponent(value),
  });

  const state = useState<SettingsCookieState>("settings-cookie", () =>
    parseSettingsCookie(cookie.value),
  );

  function persist(next: SettingsCookieState): void {
    state.value = next;
    try {
      cookie.value = Object.keys(next).length ? serializeSettingsCookie(next) : null;
    } catch {
      // Cookies blocked or full: keep the in-memory value for this page view.
    }
  }

  /** Freshest known state: the cookie as stored now, merged over nothing else. */
  function current(): SettingsCookieState {
    return cookie.value === null || cookie.value === undefined
      ? state.value
      : parseSettingsCookie(cookie.value);
  }

  function get<K extends SettingsCookieKey>(
    key: K,
  ): SettingsCookieValues[K] | undefined {
    return state.value[key];
  }

  function set<K extends SettingsCookieKey>(
    key: K,
    value: SettingsCookieValues[K],
  ): boolean {
    if (!isSettingsCookieKey(key)) return false;
    if (!SETTINGS_COOKIE_VALIDATORS[key](value)) return false;
    persist({ ...current(), [key]: value });
    return true;
  }

  function remove(key: SettingsCookieKey): void {
    const { [key]: _removed, ...rest } = current();
    persist(rest);
  }

  return { get, set, remove };
}
