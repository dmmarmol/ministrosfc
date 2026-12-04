import { describe, expect, it } from "vitest";
import messages from "../../i18n/locales/es.json";
import { renderOfflineHtml } from "../offline";

const html = renderOfflineHtml(messages.offline);

describe("renderOfflineHtml", () => {
  it("shows the offline message from the Spanish messages", () => {
    expect(html).toContain("En este momento no puedes ver datos porque estás sin conexión");
    expect(html).toContain(messages.offline.title);
    expect(html).toContain(messages.offline.retry);
  });

  it("is a complete Spanish page that search engines must not index", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<html lang="es-AR">');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">');
  });

  it("offers a retry that reloads the page and needs no other file", () => {
    expect(html).toContain("location.reload()");
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html).not.toMatch(/<link[^>]+rel="stylesheet"/);
  });

  it("escapes the text it is given", () => {
    const unsafe = renderOfflineHtml({
      title: "<b>Sin</b> & conexión",
      noData: '"><script>alert(1)</script>',
      retry: "Reintentar",
    });

    expect(unsafe).not.toContain("<script>alert(1)</script>");
    expect(unsafe).toContain("&lt;b&gt;Sin&lt;/b&gt; &amp; conexión");
  });
});
