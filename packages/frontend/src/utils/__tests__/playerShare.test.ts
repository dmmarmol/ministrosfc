import { describe, expect, it } from "vitest";
import {
  buildPlayerShareMeta,
  resolveSsrFailureStatus,
} from "../playerShare";

const base = {
  origin: "https://ministrosfc-frontend.fly.dev",
  path: "/players/p1",
  title: "Gonzalo Beguelman",
  description: "Delantero · 21 partidos",
  fallbackImage: "/images/ministrosfc_logo.jpeg",
};

describe("buildPlayerShareMeta", () => {
  it("uses the player photo and an absolute canonical url", () => {
    const meta = buildPlayerShareMeta({
      ...base,
      photoUrl: "https://cdn.example.com/p.png",
    });
    expect(meta).toEqual({
      title: "Gonzalo Beguelman",
      description: "Delantero · 21 partidos",
      image: "https://cdn.example.com/p.png",
      url: "https://ministrosfc-frontend.fly.dev/players/p1",
    });
  });

  it("falls back to the club crest as an absolute url when there is no photo", () => {
    const meta = buildPlayerShareMeta({ ...base, photoUrl: null });
    expect(meta.image).toBe(
      "https://ministrosfc-frontend.fly.dev/images/ministrosfc_logo.jpeg",
    );
  });

  it("ignores non-http photo urls", () => {
    const meta = buildPlayerShareMeta({ ...base, photoUrl: "javascript:x" });
    expect(meta.image).toContain("/images/ministrosfc_logo.jpeg");
  });

  it("tolerates a trailing slash on the origin", () => {
    const meta = buildPlayerShareMeta({
      ...base,
      origin: "https://ministrosfc-frontend.fly.dev/",
      photoUrl: null,
    });
    expect(meta.url).toBe("https://ministrosfc-frontend.fly.dev/players/p1");
  });
});

describe("resolveSsrFailureStatus", () => {
  it("is undefined when everything loaded", () => {
    expect(resolveSsrFailureStatus({ player: { id: "p1" }, errors: [] })).toBeUndefined();
  });

  it("is 404 when the API says the player does not exist", () => {
    expect(
      resolveSsrFailureStatus({ player: null, errors: [{ statusCode: 404 }] }),
    ).toBe(404);
  });

  it("is 503 for any other failure so the response is never cached", () => {
    expect(
      resolveSsrFailureStatus({ player: null, errors: [{ statusCode: 500 }] }),
    ).toBe(503);
    expect(
      resolveSsrFailureStatus({ player: { id: "p1" }, errors: [{ statusCode: 500 }] }),
    ).toBe(503);
  });
});
