import { useRoute, useRouter } from "vue-router";
import { firstQueryValue } from "~/utils/urlFilters";

export interface QueryWriteOptions {
  /** Use a replace navigation instead of a push (no history entry). */
  replace?: boolean;
}

/**
 * Thin reactive wrapper over the current route's query string. It is the only
 * place allowed to read or mutate the query (constitution, Principle VI).
 *
 * - `get(key)`                → current string value (first if repeated), "" if absent
 * - `set(key, value, opts?)`  → write one key; empty string removes it
 * - `setMany(patch, opts?)`   → write several keys in one navigation
 * - `remove(key)`             → remove the key from the URL
 * - `reset()`                 → remove every key
 */
export function useQueryParams() {
  const route = useRoute();
  const router = useRouter();

  function get(key: string): string {
    return firstQueryValue(
      route?.query?.[key] as string | string[] | null | undefined,
    );
  }

  function currentQuery(): Record<string, string> {
    const query: Record<string, string> = {};
    for (const [key, value] of Object.entries(route?.query ?? {})) {
      const first = firstQueryValue(value as string | string[] | null);
      if (first) query[key] = first;
    }
    return query;
  }

  async function navigate(
    query: Record<string, string>,
    opts?: QueryWriteOptions,
  ) {
    if (opts?.replace) await router?.replace({ query });
    else await router?.push({ query });
  }

  async function setMany(
    patch: Record<string, string | undefined | null>,
    opts?: QueryWriteOptions,
  ) {
    const query = currentQuery();
    for (const [key, value] of Object.entries(patch)) {
      if (value) query[key] = value;
      else delete query[key];
    }
    await navigate(query, opts);
  }

  async function set(key: string, value: string, opts?: QueryWriteOptions) {
    await setMany({ [key]: value }, opts);
  }

  async function remove(key: string) {
    await setMany({ [key]: undefined });
  }

  async function reset() {
    await navigate({});
  }

  return { get, set, setMany, remove, reset };
}
