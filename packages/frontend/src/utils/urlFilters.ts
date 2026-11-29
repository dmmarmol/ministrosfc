/**
 * Pure helpers for URL-synced filters (spec 024).
 * No router access here: `useQueryParams` is the only URL gateway.
 */

type QueryValue = string | null | undefined | (string | null)[];

/** First value of a (possibly repeated) query param, `""` when absent. */
export function firstQueryValue(value: QueryValue): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

/** Trim free text; whitespace-only text becomes `""`. */
export function normalizeFilterText(value: string): string {
  return value.trim();
}

/** The value if it is in `allowed` (case-sensitive), otherwise `fallback`. */
export function resolveEnumValue<T extends string>(
  value: string,
  allowed: readonly T[],
  fallback: T,
): T {
  return (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** What to write to the URL: `""` (remove the param) for empty or default values. */
export function serializeFilterValue(value: string, defaultValue: string): string {
  const normalized = normalizeFilterText(value);
  return normalized === defaultValue ? "" : normalized;
}
