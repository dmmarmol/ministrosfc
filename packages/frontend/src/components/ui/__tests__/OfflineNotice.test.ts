import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import { computed, ref } from "vue";

const offline = ref(false);
vi.mock("~/composables/useOnlineStatus", () => ({
  useOnlineStatus: () => ({
    online: computed(() => !offline.value),
    offline: computed(() => offline.value),
  }),
}));

import OfflineNotice from "../OfflineNotice.vue";

const wrappers: VueWrapper[] = [];
const mountNotice = () => {
  const wrapper = mount(OfflineNotice);
  wrappers.push(wrapper);
  return wrapper;
};

describe("UiOfflineNotice", () => {
  beforeEach(() => {
    offline.value = false;
  });
  afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()));

  it("shows nothing while online", () => {
    expect(mountNotice().text()).toBe("");
  });

  it("warns, in Spanish, that the data may be out of date while offline", () => {
    offline.value = true;

    expect(mountNotice().text()).toContain(
      "Sin conexión: los datos que ves pueden no estar actualizados.",
    );
  });

  it("is announced politely to screen readers", () => {
    offline.value = true;

    expect(mountNotice().get('[role="status"]').exists()).toBe(true);
  });

  it("appears and disappears as the connection changes", async () => {
    const wrapper = mountNotice();
    offline.value = true;
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);

    offline.value = false;
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
  });
});
