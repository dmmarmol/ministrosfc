import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CACHE_NAMES,
  handleActivate,
  handleFetch,
  handleMessage,
  type WorkerDeps,
} from "../handlers";

const ORIGIN = "https://ministrosfc.test";
const API = "https://api.ministrosfc.test";
const OFFLINE_HTML = "<!doctype html><p>offline page</p>";

/** Minimal in-memory Cache / CacheStorage, keyed by request URL. */
class FakeCache {
  entries = new Map<string, Response>();
  async match(request: Request | string) {
    const key = typeof request === "string" ? new URL(request, ORIGIN).href : request.url;
    return this.entries.get(key)?.clone();
  }
  async put(request: Request | string, response: Response) {
    const key = typeof request === "string" ? new URL(request, ORIGIN).href : request.url;
    this.entries.set(key, response);
  }
  async add(request: Request | string) {
    const url = typeof request === "string" ? new URL(request, ORIGIN).href : request.url;
    this.entries.set(url, new Response(`stored ${url}`));
  }
  async addAll(requests: Array<Request | string>) {
    for (const request of requests) await this.add(request);
  }
  async keys() {
    return [...this.entries.keys()].map((url) => new Request(url));
  }
  async delete(request: Request | string) {
    const key = typeof request === "string" ? new URL(request, ORIGIN).href : request.url;
    return this.entries.delete(key);
  }
}
class FakeCacheStorage {
  stores = new Map<string, FakeCache>();
  async open(name: string) {
    if (!this.stores.has(name)) this.stores.set(name, new FakeCache());
    return this.stores.get(name)!;
  }
  async keys() {
    return [...this.stores.keys()];
  }
  async delete(name: string) {
    return this.stores.delete(name);
  }
}

let storage: FakeCacheStorage;
let network: ReturnType<typeof vi.fn>;
let deps: WorkerDeps;

const navigation = (path: string, headers: Record<string, string> = {}) => {
  const request = new Request(`${ORIGIN}${path}`, { headers });
  Object.defineProperty(request, "mode", { value: "navigate" });
  return request;
};
const asset = (path: string) => new Request(`${ORIGIN}${path}`);
const api = (path: string, headers: Record<string, string> = {}) =>
  new Request(`${API}${path}`, { headers });

async function publicCache() {
  return storage.open(CACHE_NAMES.public);
}
const body = async (response: Response | undefined | null) => response?.text();

describe("service worker handlers", () => {
  beforeEach(() => {
    storage = new FakeCacheStorage();
    network = vi.fn();
    deps = {
      caches: storage as unknown as CacheStorage,
      fetch: network,
      offlineHtml: OFFLINE_HTML,
      timeoutMs: 3000,
    };
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  describe("pages (navigations)", () => {
    it("serves the network answer and keeps a copy of public pages", async () => {
      network.mockResolvedValue(new Response("fresh schedule"));

      const response = await handleFetch(navigation("/schedule"), deps);

      expect(await body(response)).toBe("fresh schedule");
      expect(await body(await (await publicCache()).match(`${ORIGIN}/schedule`))).toBe(
        "fresh schedule",
      );
    });

    it("serves the stored page when the network fails", async () => {
      (await publicCache()).put(`${ORIGIN}/schedule`, new Response("stored schedule"));
      network.mockRejectedValue(new TypeError("offline"));

      expect(await body(await handleFetch(navigation("/schedule"), deps))).toBe("stored schedule");
    });

    it("serves the offline page when the network fails and nothing is stored", async () => {
      network.mockRejectedValue(new TypeError("offline"));

      const response = (await handleFetch(navigation("/roster"), deps))!;

      expect(await body(response)).toBe(OFFLINE_HTML);
      expect(response.status).toBe(503);
      expect(response.headers.get("Content-Type")).toContain("text/html");
    });

    it("serves the stored page when the network is slower than the timeout", async () => {
      vi.useFakeTimers();
      (await publicCache()).put(`${ORIGIN}/`, new Response("stored home"));
      network.mockReturnValue(new Promise(() => {}));

      const pending = handleFetch(navigation("/"), deps)!;
      await vi.advanceTimersByTimeAsync(3000);

      expect(await body(await pending)).toBe("stored home");
    });

    it("keeps waiting for a slow network when nothing is stored", async () => {
      vi.useFakeTimers();
      network.mockReturnValue(
        new Promise((resolve) => setTimeout(() => resolve(new Response("late home")), 5000)),
      );

      const pending = handleFetch(navigation("/"), deps)!;
      await vi.advanceTimersByTimeAsync(5000);

      expect(await body(await pending)).toBe("late home");
    });

    it("does not store errors or redirects", async () => {
      network.mockResolvedValueOnce(new Response("not found", { status: 404 }));
      const redirected = new Response("moved");
      Object.defineProperty(redirected, "redirected", { value: true });
      network.mockResolvedValueOnce(redirected);

      await handleFetch(navigation("/missing"), deps);
      await handleFetch(navigation("/moved"), deps);

      expect((await publicCache()).entries.size).toBe(0);
    });

    it.each(["/admin/users", "/profile/player", "/login", "/games/9/signup"])(
      "never stores %s, and never serves it from storage",
      async (path) => {
        (await publicCache()).put(`${ORIGIN}${path}`, new Response("should never be served"));
        network.mockRejectedValue(new TypeError("offline"));
        const before = (await publicCache()).entries.size;

        const response = await handleFetch(navigation(path), deps);

        expect(await body(response)).toBe(OFFLINE_HTML);
        expect((await publicCache()).entries.size).toBe(before);
      },
    );

    it("does not store the answer of a denied page that loaded online", async () => {
      network.mockResolvedValue(new Response("admin page"));

      await handleFetch(navigation("/admin"), deps);

      expect((await publicCache()).entries.size).toBe(0);
    });
  });

  describe("data requests", () => {
    it("stores an anonymous API answer and serves it when offline", async () => {
      network.mockResolvedValueOnce(new Response('{"data":[1]}'));
      await handleFetch(api("/api/v1/games"), deps);
      network.mockRejectedValueOnce(new TypeError("offline"));

      const response = await handleFetch(api("/api/v1/games"), deps);

      expect(await body(response)).toBe('{"data":[1]}');
    });

    it("lets a request with a sign-in token go straight to the network", async () => {
      const request = api("/api/v1/games", { Authorization: "Bearer secret" });

      expect(handleFetch(request, deps)).toBeNull();
      expect(network).not.toHaveBeenCalled();
      expect((await publicCache()).entries.size).toBe(0);
    });

    it("never serves a stored answer to a request that has a token", async () => {
      (await publicCache()).put(`${API}/api/v1/games`, new Response("public copy"));

      expect(handleFetch(api("/api/v1/games", { Authorization: "Bearer secret" }), deps)).toBeNull();
    });

    it("does not store an unauthorized answer", async () => {
      network.mockResolvedValue(new Response("nope", { status: 401 }));

      await handleFetch(api("/api/v1/statistics/team"), deps);

      expect((await publicCache()).entries.size).toBe(0);
    });

    it.each(["/api/v1/auth/login", "/api/v1/users/me", "/api/v1/admin/x", "/api/v1/settings"])(
      "never handles %s",
      (path) => {
        expect(handleFetch(api(path), deps)).toBeNull();
      },
    );

    it("fails like the network does when offline and nothing is stored", async () => {
      network.mockRejectedValue(new TypeError("offline"));

      await expect(handleFetch(api("/api/v1/games"), deps)).rejects.toThrow("offline");
    });
  });

  describe("assets", () => {
    it.each(["/_i18n/abc123/es/messages.json", "/_fonts/inter.woff2", "/icons/icon-192.png"])(
      "keeps %s after the first visit, so the page reads right offline",
      async (path) => {
        network.mockResolvedValue(new Response("content"));
        await handleFetch(asset(path), deps);
        network.mockRejectedValue(new TypeError("offline"));

        expect(await body(await handleFetch(asset(path), deps))).toBe("content");
      },
    );

    it("serves a stored build file without touching the network", async () => {
      (await publicCache()).put(`${ORIGIN}/_nuxt/app.123.js`, new Response("code"));

      expect(await body(await handleFetch(asset("/_nuxt/app.123.js"), deps))).toBe("code");
      expect(network).not.toHaveBeenCalled();
    });

    it("fetches and keeps a build file the first time", async () => {
      network.mockResolvedValue(new Response("code"));

      await handleFetch(asset("/_nuxt/app.123.js"), deps);

      expect(await body(await (await publicCache()).match(`${ORIGIN}/_nuxt/app.123.js`))).toBe("code");
    });
  });

  describe("what the worker leaves alone", () => {
    it("ignores anything that is not a GET", () => {
      const post = new Request(`${ORIGIN}/schedule`, { method: "POST" });
      expect(handleFetch(post, deps)).toBeNull();
    });

    it("ignores other requests such as robots.txt", () => {
      expect(handleFetch(asset("/robots.txt"), deps)).toBeNull();
    });

    it("never creates a private cache", async () => {
      network.mockResolvedValue(new Response("x"));
      await handleFetch(navigation("/schedule"), deps);
      await handleFetch(api("/api/v1/games"), deps);
      handleFetch(api("/api/v1/games", { Authorization: "Bearer t" }), deps);

      expect(await storage.keys()).toEqual([CACHE_NAMES.public]);
    });
  });

  describe("activate and messages", () => {
    it("deletes caches of older versions when activating", async () => {
      await storage.open("mfc-private-v1");
      await storage.open("mfc-shell-v1");
      await storage.open("mfc-public-v0");
      await storage.open(CACHE_NAMES.public);

      await handleActivate(deps);

      expect((await storage.keys()).sort()).toEqual([CACHE_NAMES.public]);
    });

    it("purges statistics pages and data, and keeps the rest, on PURGE_STATISTICS", async () => {
      const cache = await publicCache();
      for (const url of [
        `${ORIGIN}/statistics/top-scorers`,
        `${ORIGIN}/players/5`,
        `${ORIGIN}/games/9`,
        `${ORIGIN}/tournaments`,
        `${API}/api/v1/statistics/team`,
        `${API}/api/v1/players`,
      ]) {
        await cache.put(url, new Response("stats"));
      }
      for (const url of [`${ORIGIN}/`, `${ORIGIN}/schedule`, `${ORIGIN}/_nuxt/a.js`]) {
        await cache.put(url, new Response("kept"));
      }

      await handleMessage({ type: "PURGE_STATISTICS" }, deps);

      expect([...cache.entries.keys()].sort()).toEqual(
        [`${ORIGIN}/`, `${ORIGIN}/_nuxt/a.js`, `${ORIGIN}/schedule`].sort(),
      );
    });

    it("ignores unknown messages", async () => {
      const cache = await publicCache();
      await cache.put(`${ORIGIN}/players/5`, new Response("stats"));

      await handleMessage({ type: "SOMETHING_ELSE" }, deps);
      await handleMessage(null, deps);
      await handleMessage("PURGE_STATISTICS", deps);

      expect(cache.entries.size).toBe(1);
    });
  });
});
