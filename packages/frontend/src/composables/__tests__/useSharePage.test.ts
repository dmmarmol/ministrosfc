import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastAdd = vi.hoisted(() => vi.fn());
vi.mock("@nuxt/ui/composables", () => ({ useToast: () => ({ add: toastAdd }) }));

const route = { fullPath: "/statistics/top-scorers?playerStatus=ACTIVE" };
vi.stubGlobal("useRoute", () => route);
vi.stubGlobal("useRuntimeConfig", () => ({ public: { appUrl: "https://ministrosfc.test/" } }));
vi.stubGlobal("useRequestURL", () => ({ origin: "https://fallback.test" }));

import { useSharePage } from "../useSharePage";

function setNavigator(value: Partial<Navigator>) {
  vi.stubGlobal("navigator", value);
}

describe("useSharePage", () => {
  beforeEach(() => {
    toastAdd.mockClear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.stubGlobal("useRoute", () => route);
    vi.stubGlobal("useRuntimeConfig", () => ({ public: { appUrl: "https://ministrosfc.test/" } }));
    vi.stubGlobal("useRequestURL", () => ({ origin: "https://fallback.test" }));
  });

  it("opens the native share sheet with the title and the current address, query included", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share });

    const outcome = await useSharePage().share({ title: "Goleadores" });

    expect(outcome).toBe("shared");
    expect(share).toHaveBeenCalledWith({
      title: "Goleadores",
      url: "https://ministrosfc.test/statistics/top-scorers?playerStatus=ACTIVE",
    });
    expect(toastAdd).not.toHaveBeenCalled();
  });

  it("shares an explicit address when one is given", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share });

    await useSharePage().share({ title: "Ana", url: "https://x.test/players/1" });

    expect(share).toHaveBeenCalledWith({ title: "Ana", url: "https://x.test/players/1" });
  });

  it("stays silent when the visitor dismisses the share sheet", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("closed", "AbortError"));
    const writeText = vi.fn();
    setNavigator({ share, clipboard: { writeText } as unknown as Clipboard });

    const outcome = await useSharePage().share({ title: "Ana" });

    expect(outcome).toBe("cancelled");
    expect(toastAdd).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies the address and confirms when there is no native share sheet", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ clipboard: { writeText } as unknown as Clipboard });

    const outcome = await useSharePage().share({ title: "Ana" });

    expect(outcome).toBe("copied");
    expect(writeText).toHaveBeenCalledWith(
      "https://ministrosfc.test/statistics/top-scorers?playerStatus=ACTIVE",
    );
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: "Enlace copiado" }));
  });

  it("copies the address when the browser refuses to share this content", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({
      share: vi.fn(),
      canShare: () => false,
      clipboard: { writeText } as unknown as Clipboard,
    });

    expect(await useSharePage().share({ title: "Ana" })).toBe("copied");
    expect(writeText).toHaveBeenCalled();
  });

  it("copies the address when the share sheet fails for another reason", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({
      share: vi.fn().mockRejectedValue(new DOMException("blocked", "NotAllowedError")),
      clipboard: { writeText } as unknown as Clipboard,
    });

    expect(await useSharePage().share({ title: "Ana" })).toBe("copied");
  });

  it("shows an error when copying fails too", async () => {
    setNavigator({
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } as unknown as Clipboard,
    });

    const outcome = await useSharePage().share({ title: "Ana" });

    expect(outcome).toBe("failed");
    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ title: "No se pudo compartir el enlace" }),
    );
  });

  it("falls back to the request origin when no public origin is configured", async () => {
    vi.stubGlobal("useRuntimeConfig", () => ({ public: {} }));
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share });

    await useSharePage().share({ title: "Ana" });

    expect(share.mock.calls[0]![0].url).toBe(
      "https://fallback.test/statistics/top-scorers?playerStatus=ACTIVE",
    );
  });
});
