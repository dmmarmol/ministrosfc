import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { mount } from "@vue/test-utils";

const flag = vi.hoisted(() => ({ ref: null as null | { value: boolean } }));
vi.mock("~/composables/usePageNavigationLoading", async () => {
  const { ref } = await import("vue");
  flag.ref = ref(false);
  return { usePageLoadingFlag: () => flag.ref };
});

import PageLoadingBar from "../PageLoadingBar.vue";

const render = () => mount(PageLoadingBar);
const bar = (w: ReturnType<typeof render>) => w.get("[aria-hidden=true]");
const style = (w: ReturnType<typeof render>, prop: string) => (bar(w).element as HTMLElement).style.getPropertyValue(prop);

describe("PageLoadingBar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    flag.ref!.value = false;
  });
  afterEach(() => vi.useRealTimers());

  it("is invisible and empty while idle, but keeps its status region for screen readers", () => {
    const w = render();

    expect(w.get("[role=status]").text()).toBe("");
    expect(style(w, "opacity")).toBe("0");
    expect(style(w, "width")).toBe("0%");
  });

  it("starts at the left edge, then creeps toward the right while loading", async () => {
    const w = render();
    flag.ref!.value = true;
    await nextTick();

    expect(style(w, "opacity")).toBe("1");
    expect(style(w, "width")).toBe("0%");
    vi.advanceTimersByTime(20);
    await nextTick();
    expect(style(w, "width")).toBe("85%");
    expect(style(w, "transition")).toContain("width 8000ms");
    expect(style(w, "transition")).toContain("opacity 100ms");
  });

  it("announces the Spanish label while loading", async () => {
    const w = render();
    flag.ref!.value = true;
    await nextTick();

    expect(w.get("[role=status]").text()).toBe("Cargando página");
  });

  it("jumps to full width when the page is ready, then fades out and resets", async () => {
    const w = render();
    flag.ref!.value = true;
    vi.advanceTimersByTime(20);
    await nextTick();

    flag.ref!.value = false;
    await nextTick();
    expect(style(w, "width")).toBe("100%");
    expect(style(w, "opacity")).toBe("1");
    expect(style(w, "transition")).toContain("width 200ms");

    vi.advanceTimersByTime(250);
    await nextTick();
    expect(style(w, "opacity")).toBe("0");
    vi.advanceTimersByTime(400);
    await nextTick();
    expect(style(w, "width")).toBe("0%");
    expect(style(w, "transition")).toBe("none");
    expect(w.get("[role=status]").text()).toBe("");
  });

  it("restarts from the left when a new navigation begins before the bar has faded", async () => {
    const w = render();
    flag.ref!.value = true;
    vi.advanceTimersByTime(20);
    await nextTick();
    flag.ref!.value = false;
    await nextTick();

    flag.ref!.value = true;
    await nextTick();

    expect(style(w, "width")).toBe("0%");
    expect(style(w, "opacity")).toBe("1");
    expect(style(w, "transition")).toBe("none");
  });

  it("appears at once and does not fade in slowly (the opacity transition is short)", async () => {
    const w = render();
    flag.ref!.value = true;
    vi.advanceTimersByTime(20);
    await nextTick();

    expect(style(w, "transition")).not.toMatch(/opacity [2-9]\d{3}ms/);
  });

  it("shows a static full bar for visitors who prefer reduced motion", async () => {
    const w = render();
    flag.ref!.value = true;
    await nextTick();

    expect(bar(w).classes()).toContain("motion-reduce:!w-full");
    expect(bar(w).classes()).toContain("motion-reduce:!transition-none");
  });

  it("is thin, blue from the sheet tokens, below the header and never catches clicks", () => {
    const w = render();

    expect(bar(w).classes()).toContain("h-[3px]");
    expect(bar(w).classes()).toContain("bg-[var(--sheet-blue)]");
    expect(w.get("[role=status]").classes()).toEqual(
      expect.arrayContaining(["sticky", "top-0", "h-0", "pointer-events-none"]),
    );
    expect(w.html()).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
