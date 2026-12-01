import { describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { mount } from "@vue/test-utils";

const definePageMeta = vi.fn();
vi.stubGlobal("definePageMeta", definePageMeta);
vi.stubGlobal("useHead", vi.fn());

vi.mock("~/components/pages/admin/settings/SettingsList.vue", () => ({
  default: defineComponent({
    name: "SettingsList",
    template: "<div data-testid='settings-list' />",
  }),
}));

import SettingsPage from "../settings.vue";

describe("/admin/settings page", () => {
  it("is admin-only: layout, auth middleware and requiresRole admin", () => {
    mount(SettingsPage);

    expect(definePageMeta).toHaveBeenCalledWith(
      expect.objectContaining({
        layout: "admin",
        middleware: "auth",
        requiresAuth: true,
        requiresRole: "admin",
      }),
    );
  });

  it("renders the Spanish title and the settings list", () => {
    const wrapper = mount(SettingsPage);

    expect(wrapper.get("h2").text()).toBe("Configuración");
    expect(wrapper.find('[data-testid="settings-list"]').exists()).toBe(true);
  });
});
