import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { useUrlFilter } from "../useUrlFilter";

const { url, setMock, setManyMock, removeMock, routeSpy } = vi.hoisted(() => ({
  url: { query: {} as Record<string, string> },
  setMock: vi.fn(),
  setManyMock: vi.fn(),
  removeMock: vi.fn(),
  routeSpy: vi.fn(),
}));

vi.mock("~/composables/useQueryParams", async () => {
  const { reactive } = await import("vue");
  const state = reactive(url);
  return {
    useQueryParams: () => ({
      get: (key: string) => state.query[key] ?? "",
      set: async (key: string, value: string, opts?: unknown) => {
        setMock(key, value, opts);
        if (value) state.query[key] = value;
        else delete state.query[key];
      },
      setMany: async (
        patch: Record<string, string | undefined>,
        opts?: unknown,
      ) => {
        setManyMock(patch, opts);
        for (const [k, v] of Object.entries(patch)) {
          if (v) state.query[k] = v;
          else delete state.query[k];
        }
      },
      remove: removeMock,
      reset: vi.fn(),
    }),
  };
});

vi.mock("vue-router", () => ({
  useRoute: () => routeSpy("useRoute"),
  useRouter: () => routeSpy("useRouter"),
}));

const STATUS = ["ACTIVE", "INACTIVE", "ALL"] as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  for (const k of Object.keys(url.query)) delete url.query[k];
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useUrlFilter", () => {
  it("never touches the router directly", async () => {
    url.query.search = "ana";
    const f = useUrlFilter("search", { kind: "text" });
    expect(f.value).toBe("ana");
    f.value = "bob";
    await vi.advanceTimersByTimeAsync(300);
    expect(routeSpy).not.toHaveBeenCalled();
  });

  describe("reading", () => {
    it("returns the default when the param is absent", () => {
      const f = useUrlFilter("view", {
        kind: "enum",
        allowed: ["all", "upcoming", "past"],
        defaultValue: "all",
      });
      expect(f.value).toBe("all");
    });

    it("returns allValue as default when only allValue is given", () => {
      const f = useUrlFilter("positionFilter", { kind: "enum", allowed: ["DEF"], allValue: "" });
      expect(f.value).toBe("");
    });

    it("returns a valid enum value from the URL", () => {
      url.query.statusFilter = "INACTIVE";
      const f = useUrlFilter("statusFilter", {
        kind: "enum",
        allowed: STATUS,
        allValue: "ALL",
      });
      expect(f.value).toBe("INACTIVE");
    });

    it("falls back to the default for an invalid enum value", () => {
      url.query.positionFilter = "banana";
      const f = useUrlFilter("positionFilter", {
        kind: "enum",
        allowed: ["DEF", "MID"],
        allValue: "",
      });
      expect(f.value).toBe("");
    });

    it("trims text and treats whitespace-only as empty", () => {
      url.query.search = "   ";
      const f = useUrlFilter("search", { kind: "text" });
      expect(f.value).toBe("");
    });
  });

  describe("canonical URL", () => {
    it("removes an invalid enum value with a replace navigation", async () => {
      url.query.positionFilter = "banana";
      useUrlFilter("positionFilter", {
        kind: "enum",
        allowed: ["DEF"],
        allValue: "",
      });
      await nextTick();
      expect(setMock).toHaveBeenCalledWith("positionFilter", "", { replace: true });
    });

    it("removes an incoming param equal to the default (ALL when all is default)", async () => {
      url.query.statusFilter = "ALL";
      useUrlFilter("statusFilter", { kind: "enum", allowed: STATUS, allValue: "ALL" });
      await nextTick();
      expect(setMock).toHaveBeenCalledWith("statusFilter", "", { replace: true });
    });

    it("keeps ALL when all is not the current default", async () => {
      url.query.statusFilter = "ALL";
      const f = useUrlFilter("statusFilter", {
        kind: "enum",
        allowed: STATUS,
        allValue: "ALL",
        defaultValue: "ACTIVE",
      });
      await nextTick();
      expect(setMock).not.toHaveBeenCalled();
      expect(f.value).toBe("ALL");
    });

    it("re-evaluates when a reactive default changes", async () => {
      const signedIn = ref(false);
      url.query.statusFilter = "ALL";
      const f = useUrlFilter("statusFilter", {
        kind: "enum",
        allowed: STATUS,
        allValue: "ALL",
        defaultValue: () => (signedIn.value ? "ALL" : "ACTIVE"),
      });
      await nextTick();
      expect(f.value).toBe("ALL");
      expect(setMock).not.toHaveBeenCalled();
      signedIn.value = true;
      await nextTick();
      expect(setMock).toHaveBeenCalledWith("statusFilter", "", { replace: true });
    });
  });

  describe("writing", () => {
    it("removes the param when set to the default", async () => {
      url.query.view = "past";
      const f = useUrlFilter("view", {
        kind: "enum",
        allowed: ["all", "upcoming", "past"],
        defaultValue: "all",
      });
      f.value = "all";
      await vi.runAllTimersAsync();
      expect(setMock).toHaveBeenCalledWith("view", "", { replace: false });
    });

    it("removes the param when set to allValue that is the default", async () => {
      url.query.statusFilter = "INACTIVE";
      const f = useUrlFilter("statusFilter", { kind: "enum", allowed: STATUS, allValue: "ALL" });
      f.value = "ALL";
      await vi.runAllTimersAsync();
      expect(setMock).toHaveBeenCalledWith("statusFilter", "", { replace: false });
    });

    it("writes allValue explicitly when it is not the default", async () => {
      const f = useUrlFilter("statusFilter", {
        kind: "enum",
        allowed: STATUS,
        allValue: "ALL",
        defaultValue: "ACTIVE",
      });
      f.value = "ALL";
      await vi.runAllTimersAsync();
      expect(setMock).toHaveBeenCalledWith("statusFilter", "ALL", { replace: false });
    });

    it("pushes for discrete selections", async () => {
      const f = useUrlFilter("view", { kind: "enum", allowed: ["all", "past"], defaultValue: "all" });
      f.value = "past";
      await vi.runAllTimersAsync();
      expect(setMock).toHaveBeenCalledWith("view", "past", { replace: false });
    });

    it("debounces text writes by 300 ms and uses replace", async () => {
      const f = useUrlFilter("search", { kind: "text" });
      f.value = "a";
      f.value = "an";
      f.value = "ana";
      expect(f.value).toBe("ana");
      expect(setMock).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(299);
      expect(setMock).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(setMock).toHaveBeenCalledTimes(1);
      expect(setMock).toHaveBeenCalledWith("search", "ana", { replace: true });
    });

    it("honours a custom debounce", async () => {
      const f = useUrlFilter("search", { kind: "text", debounceMs: 50 });
      f.value = "x";
      await vi.advanceTimersByTimeAsync(50);
      expect(setMock).toHaveBeenCalledWith("search", "x", { replace: true });
    });

    it("drops the page param in the same navigation when resetsPage is set", async () => {
      url.query.page = "3";
      const f = useUrlFilter("status", {
        kind: "enum",
        allowed: ["A", "B"],
        allValue: "",
        resetsPage: true,
      });
      f.value = "B";
      await vi.runAllTimersAsync();
      expect(setManyMock).toHaveBeenCalledWith(
        { status: "B", page: "" },
        { replace: false },
      );
      expect(setMock).not.toHaveBeenCalled();
    });
  });

  describe("visibleWhen", () => {
    it("returns the default and ignores writes while hidden", async () => {
      url.query.statusFilter = "INACTIVE";
      const f = useUrlFilter("statusFilter", {
        kind: "enum",
        allowed: STATUS,
        defaultValue: "ACTIVE",
        visibleWhen: false,
      });
      expect(f.value).toBe("ACTIVE");
      f.value = "ALL";
      await vi.runAllTimersAsync();
      expect(setMock).not.toHaveBeenCalled();
      expect(setManyMock).not.toHaveBeenCalled();
    });
  });

  describe("id filters", () => {
    it("holds the raw value until options arrive, then validates", async () => {
      const options = ref<readonly string[] | undefined>(undefined);
      url.query.opponentFilter = "abc";
      const f = useUrlFilter("opponentFilter", {
        kind: "id",
        allowed: () => options.value,
        allValue: "",
      });
      await nextTick();
      expect(f.value).toBe("abc");
      expect(setMock).not.toHaveBeenCalled();

      options.value = ["abc", "def"];
      await nextTick();
      expect(f.value).toBe("abc");
      expect(setMock).not.toHaveBeenCalled();
    });

    it("falls back to all and cleans the URL when the id no longer exists", async () => {
      const options = ref<readonly string[] | undefined>(undefined);
      url.query.opponentFilter = "gone";
      const f = useUrlFilter("opponentFilter", {
        kind: "id",
        allowed: () => options.value,
        allValue: "",
      });
      options.value = ["abc"];
      await nextTick();
      expect(f.value).toBe("");
      expect(setMock).toHaveBeenCalledWith("opponentFilter", "", { replace: true });
    });
  });

  it("treats undefined from a cleared select as the empty value", async () => {
    url.query.opponentTeamId = "abc";
    const f = useUrlFilter("opponentTeamId", { kind: "id", allowed: () => undefined, allValue: "ALL" });
    (f as { value: string | undefined }).value = undefined;
    await vi.runAllTimersAsync();
    expect(setMock).toHaveBeenCalledWith("opponentTeamId", "", { replace: false });
  });

  it("cancels a pending text write when its scope is disposed", async () => {
    const scope = effectScope();
    const f = scope.run(() => useUrlFilter("search", { kind: "text" }))!;
    f.value = "ana";
    scope.stop();
    await vi.advanceTimersByTimeAsync(500);
    expect(setMock).not.toHaveBeenCalled();
  });

  it("drops a stale draft when the URL changes externally", async () => {
    const f = useUrlFilter("search", { kind: "text" });
    url.query.search = "from-url";
    await nextTick();
    expect(f.value).toBe("from-url");
  });

  it("leaves foreign keys alone (only its own id is written)", async () => {
    url.query.redirect = "/x";
    const f = useUrlFilter("view", { kind: "enum", allowed: ["all", "past"], defaultValue: "all" });
    f.value = "past";
    await vi.runAllTimersAsync();
    expect(setMock).toHaveBeenCalledWith("view", "past", { replace: false });
    expect(url.query.redirect).toBe("/x");
  });
});
