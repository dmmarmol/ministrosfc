import { startKeepAlive } from "../../src/utils/keepAlive";

describe("startKeepAlive", () => {
  const env = { ...process.env };
  beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = jest.fn().mockResolvedValue({}) as unknown as typeof fetch;
    delete process.env.FLY_APP_NAME;
    delete process.env.FLY_MACHINE_ID;
    delete process.env.KEEP_ALIVE_URL;
  });
  afterEach(() => {
    jest.useRealTimers();
    process.env = { ...env };
  });

  it("does nothing outside Fly", () => {
    const stop = startKeepAlive();
    jest.advanceTimersByTime(60_000);
    expect(fetch).not.toHaveBeenCalled();
    stop();
  });

  it("pings this machine through the public URL until stopped", () => {
    process.env.FLY_APP_NAME = "my-app";
    process.env.FLY_MACHINE_ID = "abc123";
    const stop = startKeepAlive();
    jest.advanceTimersByTime(30_000);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(fetch).toHaveBeenCalledWith(
      "https://my-app.fly.dev/api/v1/health",
      expect.objectContaining({ headers: { "fly-force-instance-id": "abc123" } }),
    );
    stop();
    jest.advanceTimersByTime(30_000);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
