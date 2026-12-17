/** Build-time HTML transform: bakes a page's head + crawler text into index.html. */
import { absUrl, type SeoPage } from "./pages";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const setMeta = (html: string, attr: "name" | "property", key: string, value: string) => {
  const re = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
};

export function renderBody(page: SeoPage, extraParagraphs: string[] = []): string {
  const parts: string[] = [];
  if (page.h1) parts.push(`<h1>${esc(page.h1)}</h1>`);
  if (page.intro) parts.push(`<p>${esc(page.intro)}</p>`);
  extraParagraphs.forEach((p) => parts.push(p));
  page.sections?.forEach((s) => {
    if (s.h2) parts.push(`<h2>${esc(s.h2)}</h2>`);
    s.paragraphs.forEach((p) => parts.push(`<p>${esc(p)}</p>`));
  });
  if (page.faq?.length) {
    parts.push(`<h2>${page.lang === "en" ? "FAQ" : "שאלות נפוצות"}</h2>`);
    page.faq.forEach((f) => parts.push(`<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`));
  }
  page.links?.forEach((l) => parts.push(`<p><a href="${esc(l.href)}">${esc(l.label)}</a></p>`));
  return `<main dir="${page.lang === "en" ? "ltr" : "rtl"}" lang="${page.lang}">${parts.join("")}</main>`;
}

export function prerenderPage(template: string, page: SeoPage, bodyHtml?: string): string {
  let html = template;
  const dir = page.lang === "en" ? "ltr" : "rtl";
  html = html.replace(/<html[^>]*>/, `<html lang="${page.lang}" dir="${dir}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(page.title)}</title>`);
  html = setMeta(html, "name", "description", page.description);
  html = setMeta(html, "property", "og:title", page.title);
  html = setMeta(html, "property", "og:description", page.description);
  html = setMeta(html, "property", "og:url", absUrl(page.path));
  html = setMeta(html, "property", "og:locale", page.lang === "en" ? "en_US" : "he_IL");
  html = setMeta(html, "name", "twitter:title", page.title);
  html = setMeta(html, "name", "twitter:description", page.description);

  // Exactly one canonical, always self-referencing.
  html = html.replace(/\s*<link rel="canonical"[^>]*>/g, "");
  html = html.replace(/\s*<link rel="alternate" hreflang[^>]*>/g, "");
  const links = [`<link rel="canonical" href="${absUrl(page.path)}" />`];
  page.alternates?.forEach((a) =>
    links.push(`<link rel="alternate" hreflang="${a.hreflang}" href="${absUrl(a.path)}" />`),
  );
  html = html.replace("</head>", `    ${links.join("\n    ")}\n  </head>`);

  if (page.jsonLd) {
    const ld = `<script type="application/ld+json" id="seo-jsonld">${JSON.stringify(page.jsonLd).replace(/</g, "\\u003c")}</script>`;
    html = html.replace(/<script type="application\/ld\+json" id="site-jsonld">[\s\S]*?<\/script>/, ld);
  }
  if (bodyHtml) html = html.replace(/<div id="root">[\s\S]*?<\/div>/, `<div id="root">${bodyHtml}</div>`);
  return html;
}

/** Google Ads tag, same as in index.html: loads only after the visitor accepts cookies. */
const ADS_TAG = `<script>window.dataLayer=window.dataLayer||[];function gtag(){if(window.__habiktaAds)dataLayer.push(arguments);}window.habiktaLoadAds=function(){if(window.__habiktaAds)return;window.__habiktaAds=1;gtag('js',new Date());gtag('config','AW-17739623593');var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=AW-17739623593';document.head.appendChild(s);};try{if(localStorage.getItem('habakta_cookie_consent')==='accepted')window.habiktaLoadAds();}catch(e){}</script>`;

/**
 * Cookie banner for the static pages, which have no React app. Same storage key
 * as the site's banner, so an answer on one page counts on the other.
 */
function cookieBanner(lang: string): string {
  const he = lang === "he";
  const text = he
    ? "האתר משתמש בעוגיות הכרחיות לתפעול, ובאישורך גם בעוגיות של Google Ads למדידת פרסום."
    : "We use cookies the site needs to work and, if you agree, Google Ads cookies to measure our ads.";
  const policy = he ? "מדיניות עוגיות" : "Cookie policy";
  const ok = he ? "אישור" : "Accept";
  const no = he ? "דחייה" : "Decline";
  return `<div id="ckb" role="dialog" aria-live="polite" aria-label="${policy}" dir="${he ? "rtl" : "ltr"}" hidden style="position:fixed;inset-inline:12px;bottom:12px;z-index:2147483000;max-width:520px;margin-inline:auto;background:#fffaf0;color:#1d1210;border:2px solid #1d1210;border-radius:16px;padding:14px 16px;font:400 14px/1.5 Heebo,Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.25)">
    <p style="margin:0 0 10px">${text} <a href="/cookie-policy" style="color:inherit;text-decoration:underline">${policy}</a></p>
    <div style="display:flex;gap:8px"><button type="button" data-v="accepted" style="min-height:44px;padding:0 18px;border:0;border-radius:12px;background:#1d1210;color:#fffaf0;font:700 14px Heebo,Arial,sans-serif;cursor:pointer">${ok}</button><button type="button" data-v="declined" style="min-height:44px;padding:0 18px;border:1.5px solid #1d1210;border-radius:12px;background:transparent;color:#1d1210;font:700 14px Heebo,Arial,sans-serif;cursor:pointer">${no}</button></div>
  </div>
  <script>(function(){var b=document.getElementById('ckb');if(!b)return;var k='habakta_cookie_consent';try{if(localStorage.getItem(k))return;}catch(e){}b.hidden=false;b.addEventListener('click',function(e){var v=e.target&&e.target.getAttribute&&e.target.getAttribute('data-v');if(!v)return;try{localStorage.setItem(k,v);}catch(e){}if(v==='accepted'&&window.habiktaLoadAds)window.habiktaLoadAds();b.remove();});})();</script>`;
}

/**
 * A self-contained static page (public/groups-page/*.html) served directly at
 * its public path instead of inside an iframe: relative image paths point back
 * to /groups-page/, and the page gets its SEO head (title, description,
 * canonical, hreflang, JSON-LD), favicon and the Ads tag.
 * The page's FAQ (page.faq) is shown as a visible section before the booking
 * section, so the FAQPage markup matches what visitors see.
 */
const FAQ_CSS = `<style>
.faqs{padding-block:20px 110px}
.faqs .faqs-h{font-family:var(--display);font-weight:700;font-size:clamp(56px,7vw,120px);line-height:.9;color:var(--flame);margin:0 0 28px;-webkit-text-stroke:0}
.faqs details{border-top:2px solid var(--ink)}
.faqs details:last-of-type{border-bottom:2px solid var(--ink)}
.faqs summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:48px;padding:16px 0;font:700 clamp(19px,1.8vw,26px)/1.3 var(--body);color:var(--ink)}
.faqs summary::-webkit-details-marker{display:none}
.faqs summary::after{content:"+";flex:none;font:700 34px/1 var(--bubble);color:var(--flame);transition:transform .2s}
.faqs details[open] summary::after{transform:rotate(45deg)}
.faqs summary:focus-visible{outline:3px solid var(--flame);outline-offset:4px}
.faqs .faq-a{margin:0;padding:0 0 22px;max-width:70ch;font:400 clamp(16px,1.3vw,19px)/1.65 var(--body);color:var(--ink)}
.faqs .faq-img{display:block;width:min(240px,70%);height:auto;border-radius:12px;margin:0 0 24px}
</style>`;

function faqSection(page: SeoPage, assetBase: string): string {
  if (!page.faq?.length) return "";
  const he = page.lang === "he";
  const items = page.faq
    .map((f) => {
      const img = f.img
        ? `<img class="faq-img" src="${assetBase}${esc(f.img.src)}" alt="${esc(f.img.alt)}" width="${f.img.width}" height="${f.img.height}" loading="lazy" decoding="async">`
        : "";
      return `<details><summary>${esc(f.q)}</summary><p class="faq-a">${esc(f.a)}</p>${img}</details>`;
    })
    .join("\n      ");
  return `<section class="faqs wrap" id="faq" aria-labelledby="faq-h">
    <h2 class="faqs-h" id="faq-h">${he ? "שאלות נפוצות" : "Frequently asked questions"}</h2>
      ${items}
  </section>

  `;
}
export function prerenderStandalone(source: string, page: SeoPage, assetBase = "/groups-page/"): string {
  let html = source
    .replace(/(["'(])img\//g, `$1${assetBase}img/`)
    .replace(/\s*<meta name="robots"[^>]*>/g, "");
  // The design file leaves </head> implicit; close it after the first stylesheet
  // so the SEO tags land in the head.
  if (!html.includes("</head>")) html = html.replace("</style>", "</style>\n</head>");
  html = prerenderPage(html, page);
  const faq = faqSection(page, assetBase);
  if (faq) {
    const book = '<section class="cta band" id="book">';
    if (!html.includes(book)) throw new Error(`prerenderStandalone: booking section not found for ${page.path}`);
    html = html.replace(book, faq + book);
  }
  const ld = Array.isArray(page.jsonLd) ? page.jsonLd : page.jsonLd ? [page.jsonLd] : [];
  const head = [
    `<link rel="icon" href="/favicon.ico" sizes="any" />`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="המבורגר הבקתה" />`,
    `<meta property="og:image" content="${absUrl("/icons/icon-512.png")}" />`,
    ...ld.map((n) => `<script type="application/ld+json">${JSON.stringify(n).replace(/</g, "\\u003c")}</script>`),
    ...(faq ? [FAQ_CSS] : []),
    ADS_TAG,
  ];
  html = html.replace("</head>", `    ${head.join("\n    ")}\n  </head>`);
  const banner = cookieBanner(page.lang);
  return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${banner}\n</body>`) : `${html}
${banner}\n`;
}
