import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { mount } from "@vue/test-utils";

const share = vi.hoisted(() => vi.fn());
vi.mock("~/composables/useSharePage", () => ({ useSharePage: () => ({ share }) }));

import ShareButton from "../ShareButton.vue";

const UButtonStub = defineComponent({
  props: ["icon", "ariaLabel", "title"],
  emits: ["click"],
  template:
    '<button type="button" :data-icon="icon" :aria-label="ariaLabel" :title="title" @click="$emit(\'click\')" />',
});

function render(props: { title: string | (() => string); url?: string }) {
  return mount(ShareButton, { props, global: { stubs: { UButton: UButtonStub } } });
}

describe("ShareButton", () => {
  beforeEach(() => share.mockClear());

  it("is an icon-only button with the Material Design share icon and a Spanish label", () => {
    const button = render({ title: "Ana" }).get("button");

    expect(button.attributes("data-icon")).toBe("mdi:share-variant");
    expect(button.attributes("aria-label")).toBe("Compartir");
    expect(button.attributes("title")).toBe("Compartir");
    expect(button.text()).toBe("");
  });

  it("is 32 px square (4 px bigger than the small default)", () => {
    const html = render({ title: "Ana" }).html();

    expect(html).toContain("size-8");
  });

  it("shares the given title when clicked", async () => {
    await render({ title: "Ana García" }).get("button").trigger("click");

    expect(share).toHaveBeenCalledWith({ title: "Ana García", url: undefined });
  });

  it("shares an explicit address when one is given", async () => {
    await render({ title: "Ana", url: "https://x.test/p" }).get("button").trigger("click");

    expect(share).toHaveBeenCalledWith({ title: "Ana", url: "https://x.test/p" });
  });

  it("reads a title getter at click time, so it sees the final page title", async () => {
    let title = "Cargando";
    const button = render({ title: () => title }).get("button");
    title = "Goleadores";

    await button.trigger("click");

    expect(share).toHaveBeenCalledWith({ title: "Goleadores", url: undefined });
  });
});
