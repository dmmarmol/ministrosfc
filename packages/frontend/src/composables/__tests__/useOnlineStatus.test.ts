import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Ref } from "vue";
import { mount, type VueWrapper } from "@vue/test-utils";

let states: Map<string, Ref<unknown>>;
function useStateStub<T>(key: string, init: () => T) {
  if (!states.has(key)) states.set(key, ref(init()) as Ref<unknown>);
  return states.get(key) as Ref<T>;
}

function setOnLine(value: boolean) {
  vi.stubGlobal("navigator", { onLine: value });
}

const wrappers: VueWrapper[] = [];
async function mountWithStatus() {
  vi.resetModules();
  const { useOnlineStatus } = await import("../useOnlineStatus");
  let status!: ReturnType<typeof useOnlineStatus>;
  const wrapper = mount(
    defineComponent({
      setup() {
        status = useOnlineStatus();
        return () => h("div");
      },
    }),
  );
  wrappers.push(wrapper);
  return { wrapper, status };
}

describe("useOnlineStatus", () => {
  beforeEach(() => {
    states = new Map();
    vi.stubGlobal("useState", useStateStub);
    setOnLine(true);
  });
  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    vi.unstubAllGlobals();
  });

  it("starts online, which is also what the server render assumes", async () => {
    const { status } = await mountWithStatus();

    expect(status.online.value).toBe(true);
    expect(status.offline.value).toBe(false);
  });

  it("reads the real connection state when mounted", async () => {
    setOnLine(false);
    const { status } = await mountWithStatus();

    expect(status.offline.value).toBe(true);
  });

  it("follows the offline and online events", async () => {
    const { status } = await mountWithStatus();

    setOnLine(false);
    window.dispatchEvent(new Event("offline"));
    expect(status.offline.value).toBe(true);

    setOnLine(true);
    window.dispatchEvent(new Event("online"));
    expect(status.offline.value).toBe(false);
  });

  it("stops listening when the component unmounts", async () => {
    const { wrapper, status } = await mountWithStatus();
    wrapper.unmount();
    wrappers.splice(0);

    setOnLine(false);
    window.dispatchEvent(new Event("offline"));

    expect(status.offline.value).toBe(false);
  });
});
