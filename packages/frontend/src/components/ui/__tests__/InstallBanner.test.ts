import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import { computed, ref } from "vue";
import { InstallHint, InstallMode } from "~/utils/pwaInstall";

const mode = ref<InstallMode>(InstallMode.NATIVE);
const hint = ref<InstallHint | null>(null);
const visible = ref(true);
const install = vi.fn(async () => {
  visible.value = false;
});
const dismiss = vi.fn(() => {
  visible.value = false;
});

vi.mock("~/composables/usePwaInstall", () => ({
  usePwaInstall: () => ({
    mode: computed(() => mode.value),
    hint: computed(() => hint.value),
    visible: computed(() => visible.value),
    install,
    dismiss,
    sync: vi.fn(),
    capturePrompt: vi.fn(),
    markInstalled: vi.fn(),
  }),
}));

import InstallBanner from "../InstallBanner.vue";

const wrappers: VueWrapper[] = [];
function mountBanner() {
  const wrapper = mount(InstallBanner);
  wrappers.push(wrapper);
  return wrapper;
}

describe("UiInstallBanner", () => {
  beforeEach(() => {
    mode.value = InstallMode.NATIVE;
    hint.value = null;
    visible.value = true;
    install.mockClear();
    dismiss.mockClear();
  });
  afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()));

  describe("install banner (native prompt)", () => {
    it("invites the visitor to install, in Spanish", () => {
      const wrapper = mountBanner();

      expect(wrapper.text()).toContain("Instalá la app de Ministros FC");
      expect(wrapper.text()).toContain("Abrila desde tu pantalla de inicio");
    });

    it("is an alert with an Install action and a close control", () => {
      const wrapper = mountBanner();

      expect(wrapper.find('[role="alert"]').exists()).toBe(true);
      expect(wrapper.get('[data-slot="action"]').text()).toBe("Instalar");
      expect(wrapper.find('[data-slot="close"]').exists()).toBe(true);
    });

    it("opens the native install dialog when Install is tapped", async () => {
      const wrapper = mountBanner();

      await wrapper.get('[data-slot="action"]').trigger("click");

      expect(install).toHaveBeenCalledTimes(1);
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    });

    it("dismisses with the close control and labels it for screen readers", async () => {
      const wrapper = mountBanner();
      const close = wrapper.get('[data-slot="close"]');

      expect(close.attributes("aria-label")).toBe("Cerrar aviso de instalación");
      await close.trigger("click");

      expect(dismiss).toHaveBeenCalledTimes(1);
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    });
  });

  describe("layout", () => {
    it("is fixed to the bottom and lets clicks through everywhere but the alert", () => {
      const wrapper = mountBanner();
      const wrapperEl = wrapper.get('[data-testid="install-banner"]');

      expect(wrapperEl.classes()).toEqual(
        expect.arrayContaining(["fixed", "bottom-0", "pointer-events-none"]),
      );
      expect(wrapper.get('[role="alert"]').classes()).toContain("pointer-events-auto");
    });

    it("is not a modal: no overlay, dialog role or focus trap", () => {
      const wrapper = mountBanner();

      expect(wrapper.find('[role="dialog"]').exists()).toBe(false);
      expect(wrapper.find('[aria-modal="true"]').exists()).toBe(false);
    });
  });

  describe("visibility", () => {
    it("renders nothing when it should not be visible", () => {
      visible.value = false;

      expect(mountBanner().find('[role="alert"]').exists()).toBe(false);
    });
  });
});
