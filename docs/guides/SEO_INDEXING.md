# Search-engine indexing (spec 037)

Player names must never appear in search results. The site is **default-closed**: every page tells
crawlers not to index it, not to follow its links and not to keep a snippet or cached copy. Only a
short allowlist is open to indexing.

## How it works

- `packages/frontend/seo-rules.ts` is the single rule: `INDEXABLE_PATHS` (exact paths, no wildcards),
  `isIndexable(path)` and `ROBOTS_NOINDEX` (`noindex, nofollow, noarchive, nosnippet`).
- **Header**: `server/middleware/bot-protection.ts` sets `X-Robots-Tag` through `robotsTagFor()`
  (`server/utils/robots-tag.ts`) on every response, so it is in the first response and also on
  cached (stale-while-revalidate) responses. Outside production every page is tagged.
- **Meta tag**: `useRobotsMeta()` (called once in `src/app.vue`) puts the same value in the
  server-rendered `<head>`.
- No sitemap exists and none must be added.

## Allowlisted pages

`/schedule` and `/tournaments`. The home page is not listed because it shows the top scorers;
`/tournaments/{id}` shows scorers; `/games/**` shows lineups; statistics, roster, player pages and
every admin or profile page show player data.

## Adding a page to the allowlist

1. Confirm the page **and every component it renders** shows no individual player data.
2. Add the exact path to `INDEXABLE_PATHS`.
3. Update the expected list in `tests/unit/seo-pages-audit.test.ts` (it fails on purpose until you do).

A page added without touching `seo-rules.ts` is not indexable.

## robots.txt caveat

Never add a page that shows player data to the `Disallow` list in `server/utils/robots.ts`. A crawler
that cannot fetch a page cannot read its `noindex`, and a blocked URL can still be listed in search
results from external links. `robots.txt` only disallows private routes (admin, profile, login,
register, auth, game signup).

## Post-release checklist (names already indexed)

Pages indexed before this rule existed stay in search results until the engines re-crawl them.

1. Deploy, then open each search engine's removal tool (for example Google Search Console, Bing
   Webmaster Tools) and request removal of the old player URLs.
2. After about 8 weeks, search a player's name together with the club name in the major engines and
   confirm no result from the club's site appears (spec SC-002).
