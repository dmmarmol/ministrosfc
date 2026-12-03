import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";

type Guard = (to: { path: string }, from: { path: string }) => void;
type AfterGuard = (to: { path: string }, from: { path: string }, failure?: unknown) => void;

const router = vi.hoisted(() => ({
  before: [] as Array<(to: { path: string }, from: { path: string }) => void>,
  after: [] as Array<(to: { path: string }, from: { path: string }, failure?: unknown) => void>,
  errors: [] as Array<() => void>,
  hooks: {} as Record<string, () => void>,
}));

vi.stubGlobal("useRouter", () => ({
  beforeEach: (fn: Guard) => {
    router.before.push(fn);
    return () => router.before.splice(router.before.indexOf(fn), 1);
  },
  afterEach: (fn: AfterGuard) => {
    router.after.push(fn);
    return () => router.after.splice(router.after.indexOf(fn), 1);
  },
  onError: (fn: () => void) => {
    router.errors.push(fn);
    return () => router.errors.splice(router.errors.indexOf(fn), 1);
  },
}));
const states = new Map<string, ReturnType<typeof ref>>();
vi.stubGlobal("useState", (key: string, init: () => unknown) => {
  if (!states.has(key)) states.set(key, ref(init()));
  return states.get(key)!;
});
vi.stubGlobal("useNuxtApp", () => ({
  hook: (name: string, fn: () => void) => {
    router.hooks[name] = fn;
    return () => delete router.hooks[name];
  },
}));

import { usePageLoadingFlag, usePageNavigationLoading } from "../usePageNavigationLoading";

const navigate = (to: string, from = "/roster") =>
  router.before.forEach((guard) => guard({ path: to.split(/[?#]/)[0]! }, { path: from }));

describe("usePageNavigationLoading", () => {
  let scope: ReturnType<typeof effectScope>;
  let state: ReturnType<typeof usePageNavigationLoading>;

  beforeEach(() => {
    vi.useFakeTimers();
    router.before.length = router.after.length = router.errors.length = 0;
    router.hooks = {};
    states.clear();
    scope = effectScope();
    state = scope.run(() => usePageNavigationLoading())!;
  });
  afterEach(() => {
    scope.stop();
    vi.useRealTimers();
  });

  it("stays idle before the delay and turns on after it when the path changes", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(199);
    expect(state.isLoading.value).toBe(false);
    vi.advanceTimersByTime(1);
    expect(state.isLoading.value).toBe(true);
  });

  it("never shows when the page finishes within the delay", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(100);
    router.hooks["page:finish"]!();
    vi.advanceTimersByTime(1000);
    expect(state.isLoading.value).toBe(false);
  });

  it("turns off when the page finishes", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(300);
    router.hooks["page:finish"]!();
    expect(state.isLoading.value).toBe(false);
  });

  it("does not start for a query-only or hash-only change", () => {
    navigate("/schedule?year=2025", "/schedule");
    navigate("/schedule#top", "/schedule");
    vi.advanceTimersByTime(1000);
    expect(state.isLoading.value).toBe(false);
  });

  it("turns off when a navigation fails or is cancelled", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(300);
    router.after.forEach((fn) => fn({ path: "/schedule" }, { path: "/roster" }, new Error("cancelled")));
    expect(state.isLoading.value).toBe(false);
  });

  it("turns off on a router error", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(300);
    router.errors.forEach((fn) => fn());
    expect(state.isLoading.value).toBe(false);
  });

  it("keeps a successful navigation on until the page finishes", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(300);
    router.after.forEach((fn) => fn({ path: "/schedule" }, { path: "/roster" }));
    expect(state.isLoading.value).toBe(true);
  });

  it("does not stack timers when navigations follow each other quickly", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(150);
    navigate("/roster", "/schedule");
    vi.advanceTimersByTime(150);
    expect(state.isLoading.value).toBe(false);
    vi.advanceTimersByTime(50);
    expect(state.isLoading.value).toBe(true);
    router.hooks["page:finish"]!();
    vi.advanceTimersByTime(5000);
    expect(state.isLoading.value).toBe(false);
  });

  it("clears a stuck state after the safety timeout", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(300);
    expect(state.isLoading.value).toBe(true);
    vi.advanceTimersByTime(15_000);
    expect(state.isLoading.value).toBe(false);
  });

  it("shares its state with the loading bar through the app-wide flag", () => {
    navigate("/schedule");
    vi.advanceTimersByTime(300);
    expect(usePageLoadingFlag().value).toBe(true);
  });

  it("removes its guards when the scope is stopped", () => {
    scope.stop();
    expect(router.before).toHaveLength(0);
    expect(router.after).toHaveLength(0);
    expect(router.errors).toHaveLength(0);
  });
});
