import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import HomeCopies from "../HomeCopies.vue";

const NuxtLinkStub = defineComponent({
  props: { to: { type: String, required: true } },
  setup(props, { slots }) {
    return () => h("a", { href: props.to }, slots.default?.());
  },
});

describe("HomeCopies", () => {
  it("links the roster entry point to plain /roster so the viewer-dependent default decides the view", () => {
    const w = mount(HomeCopies, {
      global: { stubs: { NuxtLink: NuxtLinkStub, HomeArrow: true } },
    });
    const hrefs = w.findAll("a").map((a) => a.attributes("href"));
    expect(hrefs).toContain("/roster");
    expect(hrefs.some((h) => h?.includes("statusFilter"))).toBe(false);
  });
});
