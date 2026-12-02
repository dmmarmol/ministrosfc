import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";

const auth = { isAuthenticated: false };
const statisticsPublic = ref(true);

vi.mock("~/stores/auth", () => ({ useAuthStore: () => auth }));
vi.mock("~/composables/usePublicSettings", () => ({
  usePublicSettings: () => ({
    statisticsPublic: computed(() => statisticsPublic.value),
  }),
}));

import { useStatisticsAccess } from "../useStatisticsAccess";

describe("useStatisticsAccess", () => {
  beforeEach(() => {
    auth.isAuthenticated = false;
    statisticsPublic.value = true;
  });

  it("is true for an anonymous visitor while statistics are public", () => {
    expect(useStatisticsAccess().canViewFullStatistics.value).toBe(true);
  });

  it("is false for an anonymous visitor once statistics are turned off", () => {
    statisticsPublic.value = false;

    expect(useStatisticsAccess().canViewFullStatistics.value).toBe(false);
  });

  it("is true for a signed-in user whatever the flag says", () => {
    auth.isAuthenticated = true;
    statisticsPublic.value = false;

    expect(useStatisticsAccess().canViewFullStatistics.value).toBe(true);
  });

  it("reacts when the flag changes", () => {
    const { canViewFullStatistics } = useStatisticsAccess();
    expect(canViewFullStatistics.value).toBe(true);

    statisticsPublic.value = false;

    expect(canViewFullStatistics.value).toBe(false);
  });
});
