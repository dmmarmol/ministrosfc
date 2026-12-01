import { describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { mount } from "@vue/test-utils";
import { PlayerStatus, PlayerStatusMode } from "@ministrosfc/shared";

vi.mock("~/composables/useCmsCapabilities", async () => {
  const { ref } = await import("vue");
  return {
    useCmsCapabilities: () => ({
      photoUploadsEnabled: ref(false),
      loaded: ref(true),
      load: vi.fn().mockResolvedValue(undefined),
    }),
  };
});
vi.mock("~/composables/useJerseyAvailability", () => ({
  useJerseyAvailability: () => ({
    taken: { value: [] },
    loading: { value: false },
    fetch: vi.fn().mockResolvedValue(undefined),
  }),
}));
vi.mock("nuxt/app", () => ({
  useNuxtApp: () => ({ $api: vi.fn().mockResolvedValue({ data: [] }) }),
}));
vi.mock("~/components/ui/Position/Select.vue", () => ({
  default: defineComponent({ template: "<div />" }),
}));
vi.mock("~/components/ui/JerseyNumberInput.vue", () => ({
  default: defineComponent({ template: "<div />" }),
}));

import PlayerForm from "../PlayerForm.vue";

const stubs = {
  UInput: true,
  UButton: true,
  USelect: true,
  UiLoadingOverlay: true,
  UiPlayerStatusBadge: true,
};

async function submitted(wrapper: ReturnType<typeof mount>): Promise<FormData> {
  await wrapper.get("form").trigger("submit");
  return wrapper.emitted("submit")![0]![0] as unknown as FormData;
}

describe("PlayerForm status selection (spec 025)", () => {
  it("defaults a new player to Auto and sends no status", async () => {
    const wrapper = mount(PlayerForm, { global: { stubs } });

    const data = await submitted(wrapper);

    expect(data.get("statusMode")).toBe("AUTO");
    expect(data.get("status")).toBeNull();
  });

  it("sends MANUAL with the status when Inactivo is chosen", async () => {
    const wrapper = mount(PlayerForm, { global: { stubs } });

    await wrapper.get("select").setValue("INACTIVE");
    const data = await submitted(wrapper);

    expect(data.get("statusMode")).toBe("MANUAL");
    expect(data.get("status")).toBe("INACTIVE");
  });

  it("preselects Auto when editing an automatic player and keeps it Auto on save", async () => {
    const wrapper = mount(PlayerForm, {
      props: {
        initialData: {
          firstName: "Ada",
          lastName: "Lovelace",
          status: PlayerStatus.INACTIVE,
          statusMode: PlayerStatusMode.AUTO,
        },
      },
      global: { stubs },
    });

    expect((wrapper.get("select").element as HTMLSelectElement).value).toBe("AUTO");
    const data = await submitted(wrapper);
    expect(data.get("statusMode")).toBe("AUTO");
    expect(data.get("status")).toBeNull();
  });

  it("keeps a pinned player pinned when only other fields change", async () => {
    const wrapper = mount(PlayerForm, {
      props: {
        initialData: {
          firstName: "Ada",
          lastName: "Lovelace",
          status: PlayerStatus.INACTIVE,
          statusMode: PlayerStatusMode.MANUAL,
        },
      },
      global: { stubs },
    });

    const data = await submitted(wrapper);

    expect(data.get("statusMode")).toBe("MANUAL");
    expect(data.get("status")).toBe("INACTIVE");
  });
});
