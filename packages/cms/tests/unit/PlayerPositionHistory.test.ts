import { buildPositionGroups } from "../../src/utils/player-positions";

describe("buildPositionGroups", () => {
  it("buckets counts into groups and keeps the per-position detail", () => {
    const groups = buildPositionGroups([
      { position: "GK", appearances: 12 },
      { position: "CB", appearances: 2 },
      { position: "RB", appearances: 1 },
      { position: "CF", appearances: 5 },
    ]);
    expect(groups).toEqual([
      { group: "GOALKEEPER", appearances: 12, positions: [{ position: "GK", appearances: 12 }] },
      {
        group: "FORWARD",
        appearances: 5,
        positions: [{ position: "CF", appearances: 5 }],
      },
      {
        group: "DEFENDER",
        appearances: 3,
        positions: [
          { position: "CB", appearances: 2 },
          { position: "RB", appearances: 1 },
        ],
      },
    ]);
  });

  it("the detail counts add up to the group count", () => {
    const groups = buildPositionGroups([
      { position: "DMF", appearances: 4 },
      { position: "RWB", appearances: 3 },
      { position: "AMF", appearances: 1 },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.group).toBe("MIDFIELDER");
    const sum = groups[0]!.positions.reduce((n, p) => n + p.appearances, 0);
    expect(sum).toBe(groups[0]!.appearances);
    expect(groups[0]!.appearances).toBe(8);
  });

  it("treats wing-backs as midfielders and full-backs as defenders", () => {
    const groups = buildPositionGroups([
      { position: "RWB", appearances: 1 },
      { position: "LB", appearances: 1 },
    ]);
    expect(groups.map((g) => g.group).sort()).toEqual(["DEFENDER", "MIDFIELDER"]);
  });

  it("orders groups by appearances, then goalkeeper, defender, midfielder, forward", () => {
    const groups = buildPositionGroups([
      { position: "CF", appearances: 2 },
      { position: "CMF", appearances: 2 },
      { position: "CB", appearances: 2 },
      { position: "GK", appearances: 2 },
    ]);
    expect(groups.map((g) => g.group)).toEqual([
      "GOALKEEPER",
      "DEFENDER",
      "MIDFIELDER",
      "FORWARD",
    ]);
  });

  it("orders positions inside a group by appearances, then by position order", () => {
    const [group] = buildPositionGroups([
      { position: "LB", appearances: 1 },
      { position: "RB", appearances: 1 },
      { position: "CB", appearances: 3 },
    ]);
    expect(group!.positions.map((p) => p.position)).toEqual(["CB", "RB", "LB"]);
  });

  it("never lists a group with no appearances and ignores zero or unknown rows", () => {
    expect(buildPositionGroups([])).toEqual([]);
    expect(
      buildPositionGroups([
        { position: "GK", appearances: 0 },
        { position: "XX", appearances: 4 },
      ]),
    ).toEqual([]);
  });
});
