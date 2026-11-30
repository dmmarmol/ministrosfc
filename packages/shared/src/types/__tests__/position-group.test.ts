import { Position, PositionGroup, POSITION_GROUP, positionGroupOf } from "../player";

describe("positionGroupOf", () => {
  it("maps every Position value to a group", () => {
    for (const position of Object.values(Position)) {
      expect(positionGroupOf(position)).not.toBeNull();
      expect(POSITION_GROUP[position]).toBe(positionGroupOf(position));
    }
  });

  it("treats GK as goalkeeper", () => {
    expect(positionGroupOf(Position.GK)).toBe(PositionGroup.GOALKEEPER);
  });

  it.each([Position.CB, Position.RB, Position.LB])("treats %s as defender", (p) => {
    expect(positionGroupOf(p)).toBe(PositionGroup.DEFENDER);
  });

  it.each([
    Position.RWB,
    Position.LWB,
    Position.DMF,
    Position.CMF,
    Position.AMF,
    Position.RMF,
    Position.LMF,
  ])("treats %s as midfielder", (p) => {
    expect(positionGroupOf(p)).toBe(PositionGroup.MIDFIELDER);
  });

  it.each([Position.SS, Position.CF, Position.RWF, Position.LWF])(
    "treats %s as forward",
    (p) => {
      expect(positionGroupOf(p)).toBe(PositionGroup.FORWARD);
    },
  );

  it("returns null for unknown or empty input", () => {
    expect(positionGroupOf(null)).toBeNull();
    expect(positionGroupOf(undefined)).toBeNull();
    expect(positionGroupOf("XX")).toBeNull();
  });
});
