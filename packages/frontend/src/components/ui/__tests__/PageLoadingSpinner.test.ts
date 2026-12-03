import { describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { mount } from "@vue/test-utils";

const isLoading = vi.hoisted(() => ({ value: false }));
vi.mock("~/composables/usePageNavigationLoading", async () => {
  const { computed } = await import("vue");
  return { usePageNavigationLoading: () => ({ isLoading: computed(() => isLoading.value) }) };
});

import PageLoadingSpinner from "../PageLoadingSpinner.vue";
import UiSpinner from "../Spinner.vue";

const render = () => mount(PageLoadingSpinner, { global: { components: { UiSpinner } } });

describe("PageLoadingSpinner", () => {
  it("shows nothing while idle, but keeps its status region for screen readers", () => {
    isLoading.value = false;
    const wrapper = render();

    expect(wrapper.get("[role=status]").text()).toBe("");
    expect(wrapper.find(".sheet-spinner").exists()).toBe(false);
  });

  it("shows the spinner with a visible Spanish label while loading", async () => {
    isLoading.value = true;
    const wrapper = render();

    expect(wrapper.get("[role=status]").text()).toBe("Cargando página");
    expect(wrapper.find(".sheet-spinner").exists()).toBe(true);
  });

  it("does not shift the page and does not catch clicks", () => {
    isLoading.value = true;
    const classes = render().get("[role=status]").classes();

    expect(classes).toContain("fixed");
    expect(classes).toContain("pointer-events-none");
  });

  it("uses sheet tokens only", () => {
    isLoading.value = true;
    const html = render().html();

    expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(html).toContain("--sheet-");
    expect(render().get("[role=status]").classes()).toContain("sheet-portal");
  });
});
