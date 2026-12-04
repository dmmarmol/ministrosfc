import { afterEach, describe, expect, it, vi } from "vitest";
import { purgeStatistics } from "../serviceWorker";

describe("purgeStatistics", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks the controlling worker to forget the stored statistics", () => {
    const postMessage = vi.fn();
    vi.stubGlobal("navigator", { serviceWorker: { controller: { postMessage } } });

    purgeStatistics();

    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledWith({ type: "PURGE_STATISTICS" });
  });

  it("does nothing when no worker controls the page", () => {
    vi.stubGlobal("navigator", { serviceWorker: { controller: null } });

    expect(() => purgeStatistics()).not.toThrow();
  });

  it("does nothing in a browser without service workers", () => {
    vi.stubGlobal("navigator", {});

    expect(() => purgeStatistics()).not.toThrow();
  });

  it("does nothing on the server", () => {
    vi.stubGlobal("navigator", undefined);

    expect(() => purgeStatistics()).not.toThrow();
  });
});
