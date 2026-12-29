// Real 404 for unknown paths. Cloudflare Pages serves index.html with status 200
// for every path (SPA mode), so search engines saw endless copies of the home
// page ("soft 404"). Static files never reach this function (see the
// _routes.json written by the build in vite.config.ts).
//
// Known app routes (src/App.tsx) pass through untouched. Anything else still
// gets the app shell, so the visitor sees the normal "not found" screen, but
// with status 404 and noindex.
const APP_ROUTES = [
  /^\/index$/,
  /^\/login$/,
  /^\/install$/,
  /^\/track$/,
  /^\/order-confirmation\/[^/]+$/,
  /^\/group(\/[^/]+)?$/,
  /^\/kiosk$/,
  /^\/games$/,
  /^\/tractor$/,
  /^\/service$/,
  /^\/unsubscribe$/,
  /^\/courier$/,
  /^\/station-setup$/,
  /^\/pay\/[^/]+$/,
  /^\/(privacy|about|terms|cookie-policy|game-rules|accessibility-statement|faq|our-story|otef-aza|otef-tour-lunch|hamburger-kasher-netivot|eat-evening-otef|groups|events|jobs)$/,
  /^\/en\/(groups|otef-tour-lunch)$/,
  // App sections with sub-pages: allow everything under them.
  /^\/(kitchen|pos|admin|inventory|staff|events)(\/.*)?$/,
];

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;

  if (request.method !== "GET" && request.method !== "HEAD") return env.ASSETS.fetch(request);
  // A script of the build. While a new version spreads, a server may not have it yet, and Pages then answers with the
  // home page and "200". That answer used to be kept for a year as if it were the script, and the site stayed broken
  // for whoever came at that moment. So: a real script is kept, anything else is a 404 that nobody keeps.
  if (path.startsWith("/assets/")) {
    const res = await env.ASSETS.fetch(request);
    const html = (res.headers.get("content-type") || "").includes("text/html");
    if (html || res.status >= 400) return new Response("not found", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" } });
    const headers = new Headers(res.headers);
    headers.set("Cache-Control", "public, max-age=31536000, immutable");
    return new Response(res.body, { status: res.status, headers });
  }
  if (path === "/" || APP_ROUTES.some((re) => re.test(path))) return env.ASSETS.fetch(request);

  // A file that is not in the static list (new file, typo): let Pages decide,
  // but a missing file (e.g. /.well-known/x.json, /page.md) comes back as the
  // app's HTML shell with 200 - turn that into a real 404.
  if (/\.[a-z0-9]+$/i.test(path)) {
    const res = await env.ASSETS.fetch(request);
    const isHtml = (res.headers.get("content-type") || "").includes("text/html");
    if (!isHtml || /\.html?$/i.test(path) || res.status !== 200) return res;
    return notFound(res, request);
  }

  return notFound(await env.ASSETS.fetch(new URL("/", url)), request);
}

function notFound(shell, request) {
  const headers = new Headers(shell.headers);
  headers.set("X-Robots-Tag", "noindex");
  headers.set("Cache-Control", "no-store");
  return new Response(request.method === "HEAD" ? null : shell.body, { status: 404, headers });
}
