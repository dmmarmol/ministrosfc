import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import PlayerGamesFilters from "../PlayerGamesFilters.vue";

describe("PlayerGamesFilters", () => {
  it("shows Cantidad and the order select, newest first by default", () => {
    const w = mount(PlayerGamesFilters);
    expect(w.text()).toContain("Cantidad");
    expect(w.find("select#gamesLimit").exists()).toBe(true);
    const order = w.get("select#gamesSort");
    expect(order.findAll("option").map((o) => o.text())).toEqual([
      "Más recientes primero",
      "Más antiguos primero",
    ]);
    expect((order.element as HTMLSelectElement).value).toBe("desc");
  });

  it("emits update:limit when Cantidad changes", async () => {
    const w = mount(PlayerGamesFilters);
    await w.get("select#gamesLimit").setValue("ALL");
    expect(w.emitted("update:limit")).toEqual([["ALL"]]);
  });

  it("emits update:sort when the order changes", async () => {
    const w = mount(PlayerGamesFilters);
    await w.get("select#gamesSort").setValue("asc");
    expect(w.emitted("update:sort")).toEqual([["asc"]]);
  });
});
