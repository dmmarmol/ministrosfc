import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import type { Game } from "@ministrosfc/shared";
import ScheduleSections from "../ScheduleSections.vue";

const game = (id: string) => ({ id, date: "2025-05-05T15:00:00Z" }) as unknown as Game;

const section = (key: "upcoming" | "past", count: number) => ({
  key,
  title: key === "upcoming" ? "Próximos partidos" : "Partidos jugados",
  groups: [{ key: "2025-4", label: "Mayo 2025", items: [game(`${key}-1`)] }],
  count,
  empty: "Nada",
});

const mountSections = (limit: number | null, count: number, key: "upcoming" | "past" = "past") =>
  mount(ScheduleSections, {
    props: { sections: [section(key, count)], limit, filtered: false },
    global: { stubs: { GameLine: true } },
  });

describe("ScheduleSections limit note", () => {
  it("shows the note with the selected number once the cap is reached", () => {
    const w = mountSections(25, 25);
    expect(w.text()).toContain("Se muestran los 25 partidos más recientes.");
  });

  it("uses the upcoming wording for the upcoming section", () => {
    const w = mountSections(100, 100, "upcoming");
    expect(w.text()).toContain("Se muestran los 100 partidos más próximos.");
  });

  it("hides the note below the cap", () => {
    expect(mountSections(25, 24).text()).not.toContain("Se muestran los");
  });

  it("never shows the note when there is no cap (Todos)", () => {
    expect(mountSections(null, 500).text()).not.toContain("Se muestran los");
  });
});
