# Contract: Web app manifest

Declared in `nuxt.config.ts` (`pwa.manifest`); emitted by `@vite-pwa/nuxt` as `/manifest.webmanifest` and linked automatically with `<link rel="manifest">`. Override the module defaults for `lang` (`en`), `theme_color` (`#42b883`) and `background_color` (`#ffffff`).

| Member | Value |
|--------|-------|
| `name` | `Ministros FC` |
| `short_name` | `Ministros` |
| `description` | from `es.json` text, Spanish, one sentence |
| `lang` | `es-AR` |
| `start_url` | `/` |
| `scope` | `/` |
| `id` | `/` |
| `display` | `standalone` |
| `background_color` | value of `--sheet-paper` |
| `theme_color` | value of `--sheet-ink` |
| `icons` | `/icons/icon-192.png` (192x192, `any`), `/icons/icon-512.png` (512x512, `any`), `/icons/icon-maskable-512.png` (512x512, `maskable`) |

Also in `<head>`: `theme-color` meta, `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">` (180x180), `apple-mobile-web-app-capable=yes`, `apple-mobile-web-app-title=Ministros FC`.

Colours are copied from the tokens into the config (a manifest cannot use CSS variables); a unit test compares them with `sheet.css` so they cannot drift. The manifest carries no personal data and is not an indexable page.
