import { StatisticsService } from "../../src/services/StatisticsService";

const keys = jest.fn();
const del = jest.fn();

jest.mock("../../src/config/redis", () => ({
  getRedisClient: () => ({ keys, del }),
  redisKeys: { statsCache: (k: string) => `cache:stats:${k}` },
}));

describe("StatisticsService.invalidateCacheFor", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    keys.mockImplementation(async (pattern: string) => [`hit:${pattern}`]);
  });

  const clearedPatterns = () => keys.mock.calls.map(([pattern]) => pattern);

  it("clears the player's own cached statistics and positions", async () => {
    await StatisticsService.invalidateCacheFor("p1");
    expect(clearedPatterns()).toContain("cache:stats:player:p1:*");
  });

  it("also clears the all-players statistics table, whose rows carry the current position", async () => {
    await StatisticsService.invalidateCacheFor("p1");
    expect(clearedPatterns()).toContain("cache:stats:players:all:*");
  });

  it("clears the top scorers, which also show a position", async () => {
    await StatisticsService.invalidateCacheFor("p1");
    expect(clearedPatterns()).toContain("cache:stats:topscorers:*");
  });

  it("deletes the keys it finds", async () => {
    await StatisticsService.invalidateCacheFor("p1");
    expect(del).toHaveBeenCalled();
  });

  it("clears the shared tables even without a player id", async () => {
    await StatisticsService.invalidateCacheFor();
    expect(clearedPatterns()).toContain("cache:stats:players:all:*");
  });

  it("never throws when Redis fails", async () => {
    keys.mockRejectedValue(new Error("redis down"));
    await expect(StatisticsService.invalidateCacheFor("p1")).resolves.toBeUndefined();
  });
});
