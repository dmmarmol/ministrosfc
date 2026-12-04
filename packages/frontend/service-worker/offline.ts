/**
 * The page the worker serves when it cannot open a page offline (spec 038). It is built from the
 * Spanish messages (`i18n/locales/es.json`, keys `offline.*`) and needs no other file: serving
 * the app's own HTML for a different URL would make the app fail while hydrating, and the files
 * it needs may not be stored.
 */
export interface OfflineMessages {
  title: string;
  noData: string;
  retry: string;
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char]!);
}

export function renderOfflineHtml(messages: OfflineMessages): string {
  const title = escapeHtml(messages.title);
  const noData = escapeHtml(messages.noData);
  const retry = escapeHtml(messages.retry);
  // Colours are --sheet-paper and --sheet-ink (src/assets/sheet.css); the page has no stylesheet.
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<meta name="theme-color" content="#0b0b12">
<title>${title} | Ministros FC</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fbfbfc;color:#0b0b12;font:1.125rem/1.5 "Courier New",monospace}
main{max-width:32rem;padding:2rem 1.5rem}
h1{margin:0 0 1rem;font:800 clamp(2.5rem,12vw,4rem)/0.95 "Arial Narrow",Arial,sans-serif;text-transform:uppercase}
p{margin:0 0 1.5rem}
button{font:inherit;font-weight:700;color:#fbfbfc;background:#0b0b12;border:0;padding:.75rem 1.5rem;cursor:pointer}
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p>${noData}</p>
<button type="button" onclick="location.reload()">${retry}</button>
</main>
</body>
</html>
`;
}
