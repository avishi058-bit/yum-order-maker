// Short Waze link for SMS texts: habikta-burger.com/w opens navigation to the
// restaurant. A function, because the [[path]] catch-all skips _redirects.
const WAZE = "https://waze.com/ul?ll=31.43473,34.54170&navigate=yes";

export function onRequest() {
  return Response.redirect(WAZE, 302);
}
