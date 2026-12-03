# Contract: indexing signals

| Request | Required response |
|---------|-------------------|
| `GET /players/{id}`, `/roster`, `/statistics`, `/statistics/**`, `/games/**`, `/tournaments/{id}`, `/` | `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` and `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">` in the first HTML response |
| `GET /admin/**`, `/profile/**`, `/login`, `/register`, `/auth/**` | Same header (also listed in `robots.txt` as Disallow, unchanged) |
| `GET /schedule`, `/tournaments` (allowlisted) | No `X-Robots-Tag` noindex; default `index, follow` |
| Any new or unknown path | Treated as protected (noindex) |
| `GET /robots.txt` | Production: `User-agent: *` plus `Disallow` for the private paths only; never a protected public path. Non-production: `Disallow: /` (unchanged) |
| `GET /sitemap.xml` | Not served (404) |

The header must also be present when the page is served from the Nitro SWR cache.
Static assets (`/_nuxt/**`, images, fonts) are unchanged.
