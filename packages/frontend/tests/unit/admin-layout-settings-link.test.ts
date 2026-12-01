import { describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { useAuthStore } from "~/stores/auth";

vi.stubGlobal("useRoute", () => ({ meta: {} }));
vi.stubGlobal("useRouter", () => ({ push: vi.fn() }));

import AdminLayout from "~/layouts/admin.vue";

const USidebarStub = defineComponent({
  name: "USidebar",
  setup(_p, { slots }) {
    return () => h("aside", slots.default?.());
  },
});

function mountLayout(role: string) {
  const pinia = createPinia();
  setActivePinia(pinia);
  useAuthStore().user = {
    id: "u1",
    email: "ada@example.test",
    firstName: "Ada",
    lastName: "L",
    role,
  } as never;
  return mount(AdminLayout, {
    global: {
      plugins: [pinia],
      stubs: {
        USidebar: USidebarStub,
        UiColorModeToggle: true,
        NuxtLink: true,
      },
    },
    slots: { default: "<p>contenido</p>" },
  });
}

describe("admin sidebar settings link", () => {
  it("shows Configuración to an ADMIN", () => {
    const wrapper = mountLayout("ADMIN");
    const link = wrapper.findAll("button").find((b) => b.text() === "Configuración");
    expect(link).toBeDefined();
    expect(link!.attributes("to")).toBe("/admin/settings");
  });

  it.each(["EDITOR", "DT", "PLAYER"])("hides it from %s", (role) => {
    const wrapper = mountLayout(role);
    expect(wrapper.text()).not.toContain("Configuración");
  });
});
