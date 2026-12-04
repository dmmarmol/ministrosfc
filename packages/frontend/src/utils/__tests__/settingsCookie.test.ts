import { describe, expect, it } from "vitest";
import {
  SETTINGS_COOKIE_NAME,
  SETTINGS_COOKIE_VALIDATORS,
  SettingsCookieKey,
  isSettingsCookieKey,
  parseSettingsCookie,
  serializeSettingsCookie,
} from "../settingsCookie";

const KEY = SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED;

describe("settings cookie contract", () => {
  it("is one site cookie named mfc-settings", () => {
    expect(SETTINGS_COOKIE_NAME).toBe("mfc-settings");
  });

  it("has a validator for every key", () => {
    for (const key of Object.values(SettingsCookieKey)) {
      expect(typeof SETTINGS_COOKIE_VALIDATORS[key]).toBe("function");
    }
  });

  it("recognises only declared keys", () => {
    expect(isSettingsCookieKey(KEY)).toBe(true);
    expect(isSettingsCookieKey("somethingElse")).toBe(false);
    expect(isSettingsCookieKey("__proto__")).toBe(false);
  });

  it("validates the dismissed notice as a strict boolean", () => {
    const valid = SETTINGS_COOKIE_VALIDATORS[KEY];
    expect(valid(true)).toBe(true);
    expect(valid(false)).toBe(true);
    for (const wrong of ["true", 1, 0, null, undefined, {}, []]) {
      expect(valid(wrong)).toBe(false);
    }
  });
});

describe("parseSettingsCookie", () => {
  it.each([undefined, null, "", "   "])("returns an empty state for %p", (raw) => {
    expect(parseSettingsCookie(raw as string | null | undefined)).toEqual({});
  });

  it.each(["{bad", "not json", "[true]", '"text"', "42", "null", "true"])(
    "returns an empty state for unreadable or non-object content %p",
    (raw) => {
      expect(parseSettingsCookie(raw)).toEqual({});
    },
  );

  it("keeps a valid key", () => {
    expect(parseSettingsCookie('{"activeRuleNoticeDismissed":true}')).toEqual({
      activeRuleNoticeDismissed: true,
    });
  });

  it("drops a key whose value has the wrong type", () => {
    expect(parseSettingsCookie('{"activeRuleNoticeDismissed":"yes"}')).toEqual({});
  });

  it("drops unknown keys and keeps the valid ones", () => {
    const parsed = parseSettingsCookie(
      '{"activeRuleNoticeDismissed":false,"unknown":1,"__proto__":{"x":1}}',
    );
    expect(parsed).toEqual({ activeRuleNoticeDismissed: false });
    expect(Object.keys(parsed)).toEqual(["activeRuleNoticeDismissed"]);
  });
});

describe("serializeSettingsCookie", () => {
  it("round-trips a state through parse", () => {
    const state = { [KEY]: true };
    expect(parseSettingsCookie(serializeSettingsCookie(state))).toEqual(state);
  });

  it("writes a JSON object string", () => {
    expect(serializeSettingsCookie({ [KEY]: true })).toBe('{"activeRuleNoticeDismissed":true}');
    expect(serializeSettingsCookie({})).toBe("{}");
  });

  it("serialises only valid known entries", () => {
    const dirty = { [KEY]: "yes", extra: 1 } as unknown as Parameters<
      typeof serializeSettingsCookie
    >[0];
    expect(serializeSettingsCookie(dirty)).toBe("{}");
  });
});

describe("install banner dismissal (spec 038)", () => {
  const DISMISSED_AT = SettingsCookieKey.INSTALL_BANNER_DISMISSED_AT;
  const valid = SETTINGS_COOKIE_VALIDATORS[DISMISSED_AT];

  it("is stored under the installBannerDismissedAt key", () => {
    expect(DISMISSED_AT).toBe("installBannerDismissedAt");
    expect(isSettingsCookieKey("installBannerDismissedAt")).toBe(true);
  });

  it("accepts a positive integer timestamp", () => {
    expect(valid(1_764_000_000_000)).toBe(true);
    expect(valid(1)).toBe(true);
  });

  it("rejects zero, negatives, floats, NaN, Infinity and non-numbers", () => {
    for (const wrong of [0, -5, 1.5, NaN, Infinity, "1764000000000", true, null, undefined, {}, []]) {
      expect(valid(wrong)).toBe(false);
    }
  });

  it("keeps a valid timestamp through parse and serialize", () => {
    const raw = JSON.stringify({ installBannerDismissedAt: 1_764_000_000_000 });
    expect(parseSettingsCookie(raw)).toEqual({ installBannerDismissedAt: 1_764_000_000_000 });
    expect(parseSettingsCookie(serializeSettingsCookie({ installBannerDismissedAt: 5 }))).toEqual({
      installBannerDismissedAt: 5,
    });
  });

  it("drops a wrong-type value without touching other keys", () => {
    const raw = JSON.stringify({ installBannerDismissedAt: "yesterday", [KEY]: true });
    expect(parseSettingsCookie(raw)).toEqual({ [KEY]: true });
  });
});
