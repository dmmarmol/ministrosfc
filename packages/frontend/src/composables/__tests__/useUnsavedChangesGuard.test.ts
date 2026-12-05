import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";

const { routeGuard } = vi.hoisted(() => ({
  routeGuard: { fn: null as null | (() => unknown) },
}));
vi.mock("vue-router", () => ({
  onBeforeRouteLeave: (fn: () => unknown) => {
    routeGuard.fn = fn;
  },
}));

import { useUnsavedChangesGuard } from "../useUnsavedChangesGuard";

const mounted: Array<ReturnType<typeof mount>> = [];

function setup(initial = false) {
  const dirty = ref(initial);
  let guard!: ReturnType<typeof useUnsavedChangesGuard>;
  const wrapper = mount(
    defineComponent({
      setup() {
        guard = useUnsavedChangesGuard(dirty);
        return () => h("div");
      },
    }),
  );
  mounted.push(wrapper);
  return { dirty, guard, wrapper };
}

const tryLeave = () => routeGuard.fn!() as true | Promise<boolean>;

describe("useUnsavedChangesGuard", () => {
  beforeEach(() => {
    routeGuard.fn = null;
  });

  // A mounted guard keeps its beforeunload listener until unmount, so a dirty one
  // left over from a previous test would leak into the next.
  afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
  });

  it("lets navigation through when nothing changed", () => {
    const { guard } = setup(false);
    expect(tryLeave()).toBe(true);
    expect(guard.open.value).toBe(false);
  });

  it("holds navigation and opens the modal when there are unsaved changes", async () => {
    const { guard } = setup(true);
    const result = tryLeave() as Promise<boolean>;
    expect(guard.open.value).toBe(true);
    guard.leave();
    await expect(result).resolves.toBe(true);
    expect(guard.open.value).toBe(false);
  });

  it("cancels the navigation when the user stays", async () => {
    const { guard } = setup(true);
    const result = tryLeave() as Promise<boolean>;
    guard.stay();
    await expect(result).resolves.toBe(false);
    expect(guard.open.value).toBe(false);
  });

  it("a second attempt cancels the first and keeps one modal", async () => {
    const { guard } = setup(true);
    const first = tryLeave() as Promise<boolean>;
    const second = tryLeave() as Promise<boolean>;
    await expect(first).resolves.toBe(false);
    guard.leave();
    await expect(second).resolves.toBe(true);
  });

  it("allowLeave skips the check for a navigation the page starts after saving", () => {
    const { guard } = setup(true);
    guard.allowLeave();
    expect(tryLeave()).toBe(true);
    expect(guard.open.value).toBe(false);
  });

  it("asks the browser to confirm closing the tab only while dirty", () => {
    const { dirty, wrapper } = setup(true);
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    dirty.value = false;
    const clean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);

    wrapper.unmount();
    dirty.value = true;
    const afterUnmount = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(afterUnmount);
    expect(afterUnmount.defaultPrevented).toBe(false);
  });
});
