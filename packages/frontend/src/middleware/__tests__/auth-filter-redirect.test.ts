/**
 * Regression (spec 024, FR-009): a signed-out visitor opening a filtered admin
 * URL is sent to /login with the full path (filters included) and is returned
 * to the identical URL afterwards.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { RouteLocationNormalized } from "vue-router";
import { resolveReturnUrl } from "~/utils/returnUrl";

const mockNavigateTo = vi.fn((path: string) => path);
vi.mock("nuxt/app", () => ({
  navigateTo: (path: string) => mockNavigateTo(path),
}));
vi.stubGlobal(
  "defineNuxtRouteMiddleware",
  (handler: (to: RouteLocationNormalized) => unknown) => handler,
);
vi.mock("~/composables/useRuntime", () => ({
  useRuntime: () => ({ isServer: false, isClient: true }),
}));
const authStore = {
  isAuthenticated: false,
  isEditor: false,
  isAdmin: false,
  needsOnboarding: false,
  loadFromStorage: vi.fn(),
};
vi.mock("~/stores/auth", () => ({ useAuthStore: () => authStore }));

const { default: authMiddleware } = await import("../auth");

const FILTERED = "/admin/players?statusFilter=INACTIVE&search=ana";

function adminRoute(fullPath: string): RouteLocationNormalized {
  return {
    path: fullPath.split("?")[0],
    fullPath,
    query: {},
    params: {},
    hash: "",
    matched: [],
    meta: { requiresAuth: true, requiresRole: "editor" },
  } as unknown as RouteLocationNormalized;
}

beforeEach(() => {
  vi.clearAllMocks();
  authStore.isAuthenticated = false;
});

describe("filtered admin URLs and sign-in", () => {
  it("redirects to /login carrying the whole filtered path", () => {
    (authMiddleware as (to: RouteLocationNormalized) => unknown)(adminRoute(FILTERED));
    expect(mockNavigateTo).toHaveBeenCalledWith(
      `/login?redirect=${encodeURIComponent(FILTERED)}`,
    );
  });

  it("the encoded redirect resolves back to the identical URL", () => {
    const encoded = encodeURIComponent(FILTERED);
    const decoded = new URL(`https://x.test/login?redirect=${encoded}`).searchParams.get(
      "redirect",
    )!;
    expect(resolveReturnUrl(decoded, "/")).toBe(FILTERED);
  });

  it("keeps special characters in a search filter intact", () => {
    const path = "/admin/players?search=Jos%C3%A9%20%26%20Co&posFilter=CF";
    expect(resolveReturnUrl(path, "/")).toBe(path);
  });
});
