import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref, type Ref } from "vue";
import { SettingsCookieKey } from "~/utils/settingsCookie";

const KEY = SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED;

let cookieRef: Ref<string | null>;
let cookieOptions: Record<string, unknown>;
let states: Map<string, Ref<unknown>>;
let failWrites = false;

/** `useCookie` stand-in: a ref that can be made to throw on write (blocked cookies). */
function useCookieStub(_name: string, options: Record<string, unknown>) {
  cookieOptions = options;
  return new Proxy(cookieRef, {
    get: (target, prop) => Reflect.get(target, prop),
    set: (target, prop, value) => {
      if (prop === "value" && failWrites) throw new Error("cookies blocked");
      return Reflect.set(target, prop, value);
    },
  });
}

/** `useState` stand-in: one shared ref per key, initialised once. */
function useStateStub<T>(key: string, init: () => T) {
  if (!states.has(key)) states.set(key, ref(init()) as Ref<unknown>);
  return states.get(key) as Ref<T>;
}

async function load() {
  vi.resetModules();
  return import("../useSettingsCookies");
}

describe("useSettingsCookies", () => {
  beforeEach(() => {
    cookieRef = ref<string | null>(null);
    states = new Map();
    failWrites = false;
    vi.stubGlobal("useCookie", useCookieStub);
    vi.stubGlobal("useState", useStateStub);
  });

  it("returns undefined for a key that was never set", async () => {
    const { useSettingsCookies } = await load();
    expect(useSettingsCookies().get(KEY)).toBeUndefined();
  });

  it("reads the stored value from the cookie (as the SSR render does)", async () => {
    cookieRef.value = '{"activeRuleNoticeDismissed":true}';
    const { useSettingsCookies } = await load();
    expect(useSettingsCookies().get(KEY)).toBe(true);
  });

  it("stringifies the whole object when saving and returns true", async () => {
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();

    expect(cookies.set(KEY, true)).toBe(true);

    expect(cookieRef.value).toBe('{"activeRuleNoticeDismissed":true}');
    expect(cookies.get(KEY)).toBe(true);
  });

  it("can store false as well as true", async () => {
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();

    cookies.set(KEY, false);

    expect(cookies.get(KEY)).toBe(false);
    expect(cookieRef.value).toBe('{"activeRuleNoticeDismissed":false}');
  });

  it("refuses a value of the wrong type at run time and writes nothing", async () => {
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();

    expect(cookies.set(KEY, "yes" as unknown as boolean)).toBe(false);

    expect(cookieRef.value).toBeNull();
    expect(cookies.get(KEY)).toBeUndefined();
  });

  it("refuses a key that is not declared and writes nothing", async () => {
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();

    expect(cookies.set("other" as unknown as SettingsCookieKey, true as never)).toBe(false);

    expect(cookieRef.value).toBeNull();
  });

  it("removes a key and clears the cookie when nothing remains", async () => {
    cookieRef.value = '{"activeRuleNoticeDismissed":true}';
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();

    cookies.remove(KEY);

    expect(cookies.get(KEY)).toBeUndefined();
    expect(cookieRef.value).toBeNull();
  });

  it("ignores a corrupted cookie and rebuilds a valid object on the next write", async () => {
    cookieRef.value = "{bad";
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();
    expect(cookies.get(KEY)).toBeUndefined();

    cookies.set(KEY, true);

    expect(cookieRef.value).toBe('{"activeRuleNoticeDismissed":true}');
  });

  it("drops unknown keys when it rewrites the cookie", async () => {
    cookieRef.value = '{"legacy":1,"activeRuleNoticeDismissed":false}';
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();

    cookies.set(KEY, true);

    expect(cookieRef.value).toBe('{"activeRuleNoticeDismissed":true}');
  });

  it("shares one state between composable instances", async () => {
    const { useSettingsCookies } = await load();
    const first = useSettingsCookies();
    const second = useSettingsCookies();

    first.set(KEY, true);

    expect(second.get(KEY)).toBe(true);
  });

  it("keeps the value in memory and does not throw when the cookie cannot be written", async () => {
    failWrites = true;
    const { useSettingsCookies } = await load();
    const cookies = useSettingsCookies();

    expect(() => cookies.set(KEY, true)).not.toThrow();

    expect(cookies.get(KEY)).toBe(true);
  });

  it("configures a one-year, site-wide, SameSite=Lax cookie that Nuxt does not auto-parse", async () => {
    const { useSettingsCookies } = await load();
    useSettingsCookies();

    expect(cookieOptions).toMatchObject({ path: "/", sameSite: "lax", maxAge: 31_536_000 });
    expect((cookieOptions.encode as (v: string) => string)('{"a":1}')).toBe(
      encodeURIComponent('{"a":1}'),
    );
    expect((cookieOptions.decode as (v: string) => string)(encodeURIComponent('{"a":1}'))).toBe(
      '{"a":1}',
    );
  });
});

/**
 * Compile-time checks (verified by `vue-tsc`, never executed): wrong keys and
 * wrong value types must not type-check.
 */
export async function compileTimeChecks() {
  const { useSettingsCookies } = await load();
  const cookies = useSettingsCookies();
  const ok: boolean | undefined = cookies.get(KEY);
  void ok;
  // @ts-expect-error a value of the wrong type is rejected
  cookies.set(KEY, "yes");
  // @ts-expect-error a key that is not declared is rejected
  cookies.get("other");
  // @ts-expect-error a key that is not declared is rejected
  cookies.remove("other");
}
