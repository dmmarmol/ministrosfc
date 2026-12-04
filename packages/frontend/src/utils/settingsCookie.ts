/**
 * Visitor preferences stored in ONE site cookie (`mfc-settings`) that holds a
 * JSON object (docs/guides/SETTINGS_COOKIE.md). Everything here is pure: the
 * key names, the value type of each key, the run-time validators and the
 * parse/serialize pair used by `useSettingsCookies`.
 *
 * To add a preference:
 *  1. add a member to `SettingsCookieKey`,
 *  2. add its value type to `SettingsCookieValues`,
 *  3. add its validator to `SETTINGS_COOKIE_VALIDATORS` (the map is typed over
 *     every key, so a missing validator does not compile).
 *
 * Functional preferences only: no tracking, no personal data, nothing private.
 */

export const SETTINGS_COOKIE_NAME = "mfc-settings";

/** One year, in seconds. */
export const SETTINGS_COOKIE_MAX_AGE = 31_536_000;

export enum SettingsCookieKey {
  /** The visitor closed the "active players" explanation notice. */
  ACTIVE_RULE_NOTICE_DISMISSED = "activeRuleNoticeDismissed",
  /** When the visitor last dismissed the install banner or hint (epoch milliseconds). */
  INSTALL_BANNER_DISMISSED_AT = "installBannerDismissedAt",
}

/** Value type of every key. */
export interface SettingsCookieValues {
  [SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED]: boolean;
  [SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT]: number;
}

/** What the cookie holds: every key is optional (absent = never set). */
export type SettingsCookieState = Partial<SettingsCookieValues>;

type Validators = {
  [K in SettingsCookieKey]: (value: unknown) => value is SettingsCookieValues[K];
};

export const SETTINGS_COOKIE_VALIDATORS: Validators = {
  [SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED]: (
    value: unknown,
  ): value is boolean => typeof value === "boolean",
  [SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT]: (
    value: unknown,
  ): value is number => Number.isInteger(value) && (value as number) > 0,
};

const KEYS = new Set<string>(Object.values(SettingsCookieKey));

export function isSettingsCookieKey(key: string): key is SettingsCookieKey {
  return KEYS.has(key);
}

/** Keeps only declared keys whose value passes the key's validator. */
function sanitize(candidate: Record<string, unknown>): SettingsCookieState {
  const clean: Record<string, unknown> = {};
  for (const key of Object.values(SettingsCookieKey)) {
    if (!Object.prototype.hasOwnProperty.call(candidate, key)) continue;
    const value = candidate[key];
    if (SETTINGS_COOKIE_VALIDATORS[key](value)) clean[key] = value;
  }
  return clean as SettingsCookieState;
}

/**
 * Parses the raw cookie string. Never throws: missing, unreadable or
 * non-object content gives an empty state; unknown keys and values of the
 * wrong type are dropped.
 */
export function parseSettingsCookie(
  raw: string | null | undefined,
): SettingsCookieState {
  if (!raw || !raw.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return {};
  }
  return sanitize(parsed as Record<string, unknown>);
}

/** Stringifies a state, writing only declared keys with valid values. */
export function serializeSettingsCookie(state: SettingsCookieState): string {
  return JSON.stringify(sanitize(state as Record<string, unknown>));
}
