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
