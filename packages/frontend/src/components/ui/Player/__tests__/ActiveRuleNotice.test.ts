import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import { computed, ref } from "vue";
import { PLAYER_STATUS_WINDOW_GAMES } from "@ministrosfc/shared";
import { SettingsCookieKey } from "~/utils/settingsCookie";

const KEY = SettingsCookieKey.ACTIVE_RULE_NOTICE_DISMISSED;
const minActiveGames = ref(2);
const dismissed = ref<boolean | undefined>(undefined);
const setMock = vi.fn((_key: SettingsCookieKey, value: boolean) => {
  dismissed.value = value;
  return true;
});
const flagAccess = vi.fn();

// Only the minimum is provided: the notice must not depend on the statistics flag.
vi.mock("~/composables/usePublicSettings", () => ({
  usePublicSettings: () => ({ minActiveGames: computed(() => minActiveGames.value) }),
}));
vi.mock("~/composables/useStatisticsAccess", () => ({
  useStatisticsAccess: () => {
    flagAccess();
    return { canViewFullStatistics: computed(() => false) };
  },
}));
vi.mock("~/composables/useSettingsCookies", () => ({
  useSettingsCookies: () => ({
    get: () => dismissed.value,
    set: setMock,
    remove: vi.fn(),
  }),
}));

import ActiveRuleNotice from "../ActiveRuleNotice.vue";

const wrappers: VueWrapper[] = [];
function mountNotice() {
  const wrapper = mount(ActiveRuleNotice);
  wrappers.push(wrapper);
  return wrapper;
}
const message = (min: number) =>
  `Los jugadores activos son aquellos que han jugado al menos ${min} de los últimos ${PLAYER_STATUS_WINDOW_GAMES} partidos`;

describe("UiPlayerActiveRuleNotice", () => {
  beforeEach(() => {
    minActiveGames.value = 2;
    dismissed.value = undefined;
    setMock.mockClear();
    flagAccess.mockClear();
  });
  afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()));

  it("shows the Spanish rule with the default minimum of 2 out of the last 4 games", () => {
    const wrapper = mountNotice();

    expect(PLAYER_STATUS_WINDOW_GAMES).toBe(4);
    expect(wrapper.text()).toContain(
      "Los jugadores activos son aquellos que han jugado al menos 2 de los últimos 4 partidos",
    );
  });

  it("shows the minimum configured by the admins", () => {
    minActiveGames.value = 3;

    expect(mountNotice().text()).toContain(message(3));
  });

  it("follows the setting when it changes", async () => {
    const wrapper = mountNotice();
    minActiveGames.value = 4;
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain(message(4));
  });

  it("is a soft, info-colored alert with a close control", () => {
    const alert = mountNotice().get('[role="alert"]');

    expect(alert.attributes("data-variant")).toBe("soft");
    expect(alert.attributes("data-color")).toBe("info");
    expect(alert.find('[data-slot="close"]').exists()).toBe(true);
  });

  it("hides and remembers the dismissal when the close control is used", async () => {
    const wrapper = mountNotice();

    await wrapper.get('[data-slot="close"]').trigger("click");

    expect(setMock).toHaveBeenCalledWith(KEY, true);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it("renders nothing when the visitor already dismissed it", () => {
    dismissed.value = true;

    expect(mountNotice().find('[role="alert"]').exists()).toBe(false);
  });

  it("shows again when the stored value is false (not dismissed)", () => {
    dismissed.value = false;

    expect(mountNotice().find('[role="alert"]').exists()).toBe(true);
  });

  it("hides every instance at once when one is dismissed", async () => {
    const first = mountNotice();
    const second = mountNotice();

    await first.get('[data-slot="close"]').trigger("click");
    await second.vm.$nextTick();

    expect(second.find('[role="alert"]').exists()).toBe(false);
  });

  it("takes no props and does not depend on the statistics flag", () => {
    const wrapper = mountNotice();

    expect(wrapper.props()).toEqual({});
    expect(flagAccess).not.toHaveBeenCalled();
  });
});
