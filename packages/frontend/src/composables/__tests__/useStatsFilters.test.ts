import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { useStatsFilters } from "../useStatsFilters";

const { pushMock, replaceMock, mockRoute } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
  mockRoute: { query: {} as Record<string, string | string[]> },
}));

vi.mock("vue-router", () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockRoute.query = {};
});

describe("useStatsFilters on URL filters", () => {
  it("uses the first value of a repeated param", () => {
    mockRoute.query = { year: ["2023", "2024"] };
    expect(useStatsFilters().year.value).toBe("2023");
  });

  it("choosing the all option clears the param instead of writing ALL", () => {
    mockRoute.query = { year: "2023" };
    useStatsFilters().year.value = "ALL";
    expect(pushMock).toHaveBeenCalledWith({ query: {} });
  });

  it("playerStatus: default ACTIVE is never written", async () => {
    mockRoute.query = { playerStatus: "INACTIVE" };
    useStatsFilters().playerStatus.value = "ACTIVE";
    expect(pushMock).toHaveBeenCalledWith({ query: {} });
  });

  it("playerStatus: all is not its default, so ALL is written explicitly", () => {
    const { playerStatus } = useStatsFilters();
    playerStatus.value = "ALL";
    expect(pushMock).toHaveBeenCalledWith({ query: { playerStatus: "ALL" } });
  });

  it("playerStatus: an invalid value falls back to ACTIVE and is cleaned", async () => {
    mockRoute.query = { playerStatus: "banana" };
    const { playerStatus } = useStatsFilters();
    await nextTick();
    expect(playerStatus.value).toBe("ACTIVE");
    expect(replaceMock).toHaveBeenCalledWith({ query: {} });
  });

  it("playerSearch writes are debounced and replace history", async () => {
    vi.useFakeTimers();
    const { playerSearch } = useStatsFilters();
    playerSearch.value = "an";
    playerSearch.value = "ana";
    expect(pushMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(replaceMock).toHaveBeenCalledTimes(1);
    expect(replaceMock).toHaveBeenCalledWith({ query: { playerSearch: "ana" } });
    vi.useRealTimers();
  });
});
