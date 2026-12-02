import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import PlayerFicha from "~/components/player/PlayerFicha.vue";

function mountFicha(player: Record<string, unknown>) {
  return mount(PlayerFicha, {
    props: {
      player: { id: "p1", firstName: "Ana", lastName: "Gómez", ...player } as never,
      asLink: false,
      showStats: false,
    },
  });
}

describe("PlayerFicha position", () => {
  it("shows the current position when there is one", () => {
    const w = mountFicha({ position: "GK", currentPosition: "CF" });
    expect(w.text()).toContain("CF");
    expect(w.text()).not.toContain("GK");
    expect(w.attributes("aria-label") ?? w.html()).toContain("Delantero Centro");
  });

  it("falls back to the default position", () => {
    const w = mountFicha({ position: "CB", currentPosition: null });
    expect(w.text()).toContain("CB");
  });
});

describe("PlayerFicha names", () => {
  const nameLines = (w: ReturnType<typeof mountFicha>) =>
    w.findAll("p").map((p) => p.text());

  it("shows last name, first name, and the nickname next to the position", () => {
    const w = mountFicha({ firstName: "Ana", lastName: "Gómez", nickname: "Nena", position: "CF" });
    const lines = nameLines(w);
    expect(lines[0]).toBe("Gómez");
    expect(lines[1]).toBe("Ana");
    expect(lines.some((l) => l.includes("“Nena”") && l.includes("CF"))).toBe(true);
  });

  it("uses the first name as title without a last name, with the nickname next to the position", () => {
    const w = mountFicha({ firstName: "Ana", lastName: "", nickname: "Nena", position: "CF" });
    const lines = nameLines(w);
    expect(lines[0]).toBe("Ana");
    expect(lines.filter((l) => l === "Ana")).toHaveLength(1);
    expect(lines.some((l) => l.includes("“Nena”") && l.includes("CF"))).toBe(true);
  });

  it('treats "-" as no value and leaves the nickname space empty', () => {
    const w = mountFicha({ firstName: "Ana", lastName: "-", nickname: "-", position: "CF" });
    const lines = nameLines(w);
    expect(lines[0]).toBe("Ana");
    expect(w.text()).not.toContain("-");
    expect(w.text()).not.toContain("“");
  });
});

describe("PlayerFicha position row", () => {
  it("is pushed to the bottom of the card body so every card lines it up", () => {
    const w = mountFicha({ nickname: "Nena", position: "CF" });
    const row = w.findAll("p").find((p) => p.text().includes("“Nena”"))!;
    expect(row.classes()).toContain("mt-auto");
    expect(row.element.parentElement!.classList.contains("flex-1")).toBe(true);
  });
});

describe("PlayerFicha width", () => {
  it("fills its container instead of fitting its content", () => {
    const w = mountFicha({});
    expect(w.classes()).toEqual(expect.arrayContaining(["h-full", "w-full"]));
  });
});
