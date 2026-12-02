/**
 * Unit tests: roster page data key
 *
 * The public route is cached with swr, so the payload hydrated into the page is the one rendered
 * for the signed-out default (ACTIVE). The useAsyncData key must follow the status filter, or a
 * direct visit to ?statusFilter=INACTIVE finds ACTIVE data under the same key and shows nothing.
 */
import { describe, it, expect, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { ref, computed, watch, watchEffect, h, resolveComponent, defineComponent, Suspense } from "vue";

vi.stubGlobal("ref", ref);
vi.stubGlobal("computed", computed);
vi.stubGlobal("watch", watch);
vi.stubGlobal("watchEffect", watchEffect);
vi.stubGlobal("h", h);
vi.stubGlobal("resolveComponent", resolveComponent);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useNuxtApp", () => ({ $api: vi.fn(async () => ({ data: [] })) }));

const statusFilter = ref("ACTIVE");
const signedIn = { value: false };

vi.mock("../../src/stores/auth", () => ({
  useAuthStore: () => ({ get isAuthenticated() { return signedIn.value; } }),
}));
vi.mock("../../src/composables/useUrlFilters", () => ({
  useUrlFilters: () => ({
    filters: { search: ref(""), positionFilter: ref(""), statusFilter },
  }),
}));

const keys: string[] = [];
vi.stubGlobal("useAsyncData", async (key: unknown, _fetcher: unknown) => {
  if (typeof key === "function") keys.push((key as () => string)());
  else keys.push(key as string);
  return { data: ref({ data: [] }), pending: ref(false) };
});

describe("roster page useAsyncData key", () => {
  it("includes the effective status so each filter has its own payload", async () => {
    const Roster = (await import("../../src/pages/roster.vue")).default;
    const Wrapper = defineComponent({
      render: () => h(Suspense, null, { default: () => h(Roster as any) }),
    });

    statusFilter.value = "INACTIVE";
    mount(Wrapper);
    await flushPromises();

    expect(keys).toContain("roster-INACTIVE");
    expect(keys).not.toContain("roster");
  });
});

describe("roster page active-player notice (spec 028)", () => {
  async function mountRoster() {
    const Roster = (await import("../../src/pages/roster.vue")).default;
    const Wrapper = defineComponent({
      render: () => h(Suspense, null, { default: () => h(Roster as any) }),
    });
    const wrapper = mount(Wrapper);
    await flushPromises();
    return wrapper;
  }

  it.each([false, true])("shows the notice directly above the filters when signed in is %s", async (isSignedIn) => {
    signedIn.value = isSignedIn;
    const wrapper = await mountRoster();
    const html = wrapper.html();

    expect(wrapper.findAll('[data-testid="active-rule-notice"]')).toHaveLength(1);
    expect(html.indexOf("active-rule-notice")).toBeGreaterThan(-1);
    expect(html.indexOf("active-rule-notice")).toBeLessThan(html.indexOf('role="search"'));
  });
});
