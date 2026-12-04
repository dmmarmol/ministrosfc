/** Messages the page sends to the service worker (contracts/service-worker.md). */
export enum WorkerMessageType {
  /** Statistics stopped being public: forget every stored statistics page and answer. */
  PURGE_STATISTICS = "PURGE_STATISTICS",
}
