/** Absolute-URL share metadata (Open Graph / Twitter) for a public player page. */
export interface PlayerShareMeta {
  title: string;
  description: string;
  image: string;
  url: string;
}

interface ShareInput {
  origin: string;
  path: string;
  title: string;
  description: string;
  photoUrl?: string | null;
  fallbackImage: string;
}

const HTTP_URL = /^https?:\/\//i;

export function buildPlayerShareMeta(input: ShareInput): PlayerShareMeta {
  const origin = input.origin.replace(/\/+$/, "");
  const photo = input.photoUrl && HTTP_URL.test(input.photoUrl) ? input.photoUrl : null;
  return {
    title: input.title,
    description: input.description,
    image: photo ?? `${origin}${input.fallbackImage}`,
    url: `${origin}${input.path}`,
  };
}

/**
 * Status to answer with when the server render could not load what the page needs.
 * Public pages are cached by Nitro, which never stores responses with status >= 400, so a
 * transient API failure (cold database, restart) is not frozen into a "not found" page.
 */
export function resolveSsrFailureStatus(input: {
  player: unknown;
  errors: ReadonlyArray<{ statusCode?: number } | null | undefined>;
}): 404 | 503 | undefined {
  const failed = input.errors.filter(Boolean);
  if (!input.player && failed.some((e) => e?.statusCode === 404)) return 404;
  if (!input.player || failed.length > 0) return 503;
  return undefined;
}
