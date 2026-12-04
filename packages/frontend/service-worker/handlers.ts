import { WorkerMessageType } from "./messages";
import {
  isApiPath,
  isDeniedPath,
  isStatisticsPath,
  isStorable,
  shouldStore,
} from "./rules";

/**
 * Fetch routing and message handling of the service worker (spec 038,
 * contracts/service-worker.md). `caches` and `fetch` are passed in, so tests can fake them;
 * `sw.ts` only wires the browser events to these functions.
 *
 * Only public pages and anonymous API answers are stored. A request that carries a sign-in
 * token, and every page or endpoint that needs sign-in, is never stored nor served from storage.
 */

/** The one cache: public pages, build files and anonymous API answers. */
export const CACHE_NAMES = {
  public: "mfc-public-v1",
} as const;

/** Files whose path changes when their content changes: stored once, then served from storage. */
const CONTENT_ADDRESSED_PREFIXES = ["/_nuxt/", "/_i18n/", "/_fonts/", "/icons/"];

export const NETWORK_TIMEOUT_MS = 3000;

export interface WorkerDeps {
  caches: CacheStorage;
  fetch: (request: Request) => Promise<Response>;
  /** Self-contained page served when a navigation cannot be answered (see `offline.ts`). */
  offlineHtml: string;
  timeoutMs?: number;
}

async function storeCopy(
  deps: WorkerDeps,
  request: Request,
  response: Response,
): Promise<void> {
  if (!shouldStore(response)) return;
  const cache = await deps.caches.open(CACHE_NAMES.public);
  await cache.put(request, response.clone());
}

async function storedCopy(
  deps: WorkerDeps,
  request: Request,
): Promise<Response | undefined> {
  const cache = await deps.caches.open(CACHE_NAMES.public);
  return cache.match(request);
}

function offlinePage(deps: WorkerDeps): Promise<Response> {
  return Promise.resolve(
    new Response(deps.offlineHtml, {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }),
  );
}

/** Network first; a stored copy answers when the network fails or is slower than the timeout. */
async function networkFirst(
  request: Request,
  deps: WorkerDeps,
  options: { keep: boolean; onFailure: () => Promise<Response> },
): Promise<Response> {
  const network = deps.fetch(request).then(async (response) => {
    if (options.keep) await storeCopy(deps, request, response);
    return response;
  });
  // The race below may end first; never leave a rejection unhandled.
  network.catch(() => undefined);

  const timeout = new Promise<null>((resolve) =>
    setTimeout(() => resolve(null), deps.timeoutMs ?? NETWORK_TIMEOUT_MS),
  );

  try {
    const first = await Promise.race([network, timeout]);
    if (first) return first;
    const stored = options.keep ? await storedCopy(deps, request) : undefined;
    return stored ?? (await network);
  } catch {
    const stored = options.keep ? await storedCopy(deps, request) : undefined;
    return stored ?? options.onFailure();
  }
}

async function cacheFirst(request: Request, deps: WorkerDeps): Promise<Response> {
  const stored = await storedCopy(deps, request);
  if (stored) return stored;
  const response = await deps.fetch(request);
  await storeCopy(deps, request, response);
  return response;
}

/**
 * Returns the answer for a request, or null to let the browser handle it (the network, no
 * storage involved).
 */
export function handleFetch(
  request: Request,
  deps: WorkerDeps,
): Promise<Response> | null {
  if (!isStorable(request)) return null;

  const { pathname } = new URL(request.url);
  const denied = isDeniedPath(pathname);

  if (request.mode === "navigate") {
    return networkFirst(request, deps, {
      keep: !denied,
      onFailure: () => offlinePage(deps),
    });
  }

  if (denied) return null;

  if (CONTENT_ADDRESSED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return cacheFirst(request, deps);
  }

  if (isApiPath(pathname)) {
    return networkFirst(request, deps, {
      keep: true,
      // Offline with nothing stored: fail like the network does, the page shows its own message.
      onFailure: () => Promise.reject(new TypeError("offline")),
    });
  }

  return null;
}

/** Removes caches that belong to an older version of the worker. */
export async function handleActivate(deps: WorkerDeps): Promise<void> {
  const current = new Set<string>(Object.values(CACHE_NAMES));
  const names = await deps.caches.keys();
  await Promise.all(
    names.filter((name) => !current.has(name)).map((name) => deps.caches.delete(name)),
  );
}

/** Removes every stored statistics page and data answer (they stopped being public). */
async function purgeStatistics(deps: WorkerDeps): Promise<void> {
  const cache = await deps.caches.open(CACHE_NAMES.public);
  const requests = await cache.keys();
  await Promise.all(
    requests
      .filter((request) => isStatisticsPath(new URL(request.url).pathname))
      .map((request) => cache.delete(request)),
  );
}

export async function handleMessage(
  data: unknown,
  deps: WorkerDeps,
): Promise<void> {
  const type =
    typeof data === "object" && data !== null
      ? (data as { type?: unknown }).type
      : undefined;
  if (type === WorkerMessageType.PURGE_STATISTICS) await purgeStatistics(deps);
}
