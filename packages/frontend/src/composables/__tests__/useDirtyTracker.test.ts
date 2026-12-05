import { describe, expect, it } from "vitest";
import { reactive } from "vue";
import { useDirtyTracker } from "../useDirtyTracker";

describe("useDirtyTracker", () => {
  it("is clean at first, dirty after a change, clean again when the value returns", () => {
    const form = reactive({ name: "Ana", tags: ["a"] });
    const { dirty } = useDirtyTracker(() => form);
    expect(dirty.value).toBe(false);
    form.name = "Beto";
    expect(dirty.value).toBe(true);
    form.name = "Ana";
    expect(dirty.value).toBe(false);
  });

  it("sees changes inside nested data", () => {
    const form = reactive({ tags: ["a"] });
    const { dirty } = useDirtyTracker(() => form);
    form.tags.push("b");
    expect(dirty.value).toBe(true);
  });

  it("rebase makes the current values the clean ones", () => {
    const form = reactive({ name: "Ana" });
    const { dirty, rebase } = useDirtyTracker(() => form);
    form.name = "Beto";
    rebase();
    expect(dirty.value).toBe(false);
    form.name = "Cris";
    expect(dirty.value).toBe(true);
  });
});
