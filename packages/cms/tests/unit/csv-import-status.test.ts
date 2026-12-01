import { PlayerStatus } from "@prisma/client";
import { mapPlayerStatus } from "../../src/services/csv-import/helpers";

// Spec 025: the CSV status column is no longer authoritative. It only seeds a
// placeholder that the status calculation overwrites after the import.
describe("mapPlayerStatus (placeholder only)", () => {
  it.each([
    ["INACTIVE", PlayerStatus.INACTIVE],
    [" inactive ", PlayerStatus.INACTIVE],
    ["ACTIVE", PlayerStatus.ACTIVE],
    ["", PlayerStatus.ACTIVE],
    ["whatever", PlayerStatus.ACTIVE],
  ])("maps %p to %s", (raw, expected) => {
    expect(mapPlayerStatus(raw)).toBe(expected);
  });
});
