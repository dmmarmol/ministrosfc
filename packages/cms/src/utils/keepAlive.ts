import { logger } from "./logger";

const KEEP_ALIVE_INTERVAL_MS = 10_000;

/**
 * Fly's proxy autostops machines it sees as idle, and a background job holds no
 * open request, so a long import would be killed mid-run. While a job runs, this
 * pings the machine through its public URL so the proxy keeps seeing traffic.
 *
 * It only activates on Fly (FLY_APP_NAME is set there); locally it is a no-op.
 * `fly-force-instance-id` pins the ping to THIS machine rather than a sibling.
 * Returns a stop function.
 */
export function startKeepAlive(): () => void {
  const url =
    process.env.KEEP_ALIVE_URL ??
    (process.env.FLY_APP_NAME
      ? `https://${process.env.FLY_APP_NAME}.fly.dev/api/v1/health`
      : null);
  if (!url) return () => undefined;

  const headers: Record<string, string> = {};
  if (process.env.FLY_MACHINE_ID) {
    headers["fly-force-instance-id"] = process.env.FLY_MACHINE_ID;
  }

  const timer = setInterval(() => {
    fetch(url, { headers, signal: AbortSignal.timeout(5_000) }).catch((error) => {
      logger.warn({ error: String(error) }, "Import keep-alive ping failed");
    });
  }, KEEP_ALIVE_INTERVAL_MS);
  timer.unref();

  return () => clearInterval(timer);
}
