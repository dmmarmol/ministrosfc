import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { ROBOTS_NOINDEX } from "../../../seo-rules";

const path = ref("/roster");
const useSeoMeta = vi.fn();

vi.stubGlobal("useRoute", () => ({ get path() { return path.value; } }));
vi.stubGlobal("useSeoMeta", useSeoMeta);

import { useRobotsMeta } from "../useRobotsMeta";

function robotsValue(): string | undefined {
  const meta = useSeoMeta.mock.calls.at(-1)![0] as { robots: () => string | undefined };
  return meta.robots();
}

describe("useRobotsMeta", () => {
  beforeEach(() => {
    useSeoMeta.mockClear();
    path.value = "/roster";
  });

  it("sets the do-not-index value on a protected route", () => {
    useRobotsMeta();
    expect(robotsValue()).toBe(ROBOTS_NOINDEX);
  });

  it("sets no do-not-index value on an allowlisted route", () => {
    path.value = "/schedule";
    useRobotsMeta();
    expect(robotsValue()).toBeUndefined();
  });

  it("follows the route as it changes", () => {
    useRobotsMeta();
    path.value = "/schedule";
    expect(robotsValue()).toBeUndefined();
    path.value = "/players/abc";
    expect(robotsValue()).toBe(ROBOTS_NOINDEX);
  });
});
