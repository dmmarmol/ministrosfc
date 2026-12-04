import { WorkerMessageType } from "../../service-worker/messages";

/**
 * Tells the service worker that the statistics stopped being public, so it forgets every stored
 * statistics page and answer (spec 038, FR-015). Safe anywhere: it does nothing on the server, in
 * browsers without service workers and while no worker controls the page.
 */
export function purgeStatistics(): void {
  if (typeof navigator === "undefined") return;
  navigator.serviceWorker?.controller?.postMessage({
    type: WorkerMessageType.PURGE_STATISTICS,
  });
}
