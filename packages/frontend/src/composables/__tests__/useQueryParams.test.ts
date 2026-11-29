import { beforeEach, describe, expect, it, vi } from "vitest";
import { useQueryParams } from "../useQueryParams";

const { pushMock, replaceMock, mockRoute } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  replaceMock: vi.fn(),
  mockRoute: { query: {} as Record<string, string | string[]> },
}));

vi.mock("vue-router", () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
}));

describe("useQueryParams", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRoute.query = {};
  });

  describe("get", () => {
    it("returns an empty string when the key is absent", () => {
      expect(useQueryParams().get("year")).toBe("");
    });

    it("returns the value", () => {
      mockRoute.query = { year: "2025" };
      expect(useQueryParams().get("year")).toBe("2025");
    });

    it("returns the first value of a repeated param", () => {
      mockRoute.query = { search: ["a", "b"] };
      expect(useQueryParams().get("search")).toBe("a");
    });
  });

  describe("set", () => {
    it("pushes the merged query by default", async () => {
      mockRoute.query = { redirect: "/x" };
      await useQueryParams().set("year", "2025");
      expect(pushMock).toHaveBeenCalledWith({
        query: { redirect: "/x", year: "2025" },
      });
      expect(replaceMock).not.toHaveBeenCalled();
    });

    it("removes the key for an empty value", async () => {
      mockRoute.query = { year: "2025", tournament: "t" };
      await useQueryParams().set("year", "");
      expect(pushMock).toHaveBeenCalledWith({ query: { tournament: "t" } });
    });

    it("uses a replace navigation when replace is true", async () => {
      await useQueryParams().set("search", "ana", { replace: true });
      expect(replaceMock).toHaveBeenCalledWith({ query: { search: "ana" } });
      expect(pushMock).not.toHaveBeenCalled();
    });
  });

  describe("setMany", () => {
    it("writes several keys in one navigation preserving foreign keys", async () => {
      mockRoute.query = { redirect: "/x", page: "3" };
      await useQueryParams().setMany({ search: "ana", status: "ACTIVE" });
      expect(pushMock).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith({
        query: { redirect: "/x", page: "3", search: "ana", status: "ACTIVE" },
      });
    });

    it("removes keys whose value is empty or undefined", async () => {
      mockRoute.query = { a: "1", b: "2", c: "3" };
      await useQueryParams().setMany({ a: "", b: undefined, c: "9" });
      expect(pushMock).toHaveBeenCalledWith({ query: { c: "9" } });
    });

    it("supports replace", async () => {
      await useQueryParams().setMany({ a: "1" }, { replace: true });
      expect(replaceMock).toHaveBeenCalledWith({ query: { a: "1" } });
    });
  });

  describe("route without query", () => {
    it("treats a missing query as empty", async () => {
      mockRoute.query = undefined as unknown as Record<string, string>;
      const qp = useQueryParams();
      expect(qp.get("a")).toBe("");
      await qp.set("a", "1");
      expect(pushMock).toHaveBeenCalledWith({ query: { a: "1" } });
    });
  });

  describe("remove and reset", () => {
    it("remove drops one key and keeps the others", async () => {
      mockRoute.query = { a: "1", b: "2" };
      await useQueryParams().remove("a");
      expect(pushMock).toHaveBeenCalledWith({ query: { b: "2" } });
    });

    it("reset clears the whole query", async () => {
      mockRoute.query = { a: "1" };
      await useQueryParams().reset();
      expect(pushMock).toHaveBeenCalledWith({ query: {} });
    });
  });
});
