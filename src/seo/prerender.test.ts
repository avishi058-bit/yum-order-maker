import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { execFileSync } from "child_process";
import { SEO_PAGES } from "./pages";
import { prerenderPage, renderBody } from "./prerender";

const tpl = readFileSync("index.html", "utf8");
const count = (s: string, re: RegExp) => (s.match(re) || []).length;
const addedPages = [
  SEO_PAGES.jobs,
  SEO_PAGES.events,
  SEO_PAGES.about,
  SEO_PAGES.privacy,
  SEO_PAGES.terms,
  SEO_PAGES.cookiePolicy,
  SEO_PAGES.gameRules,
  SEO_PAGES.accessibilityStatement,
];

describe("public page prerender", () => {
  it("source index.html has no canonical (the build adds the home one)", () => {
    expect(count(tpl, /rel="canonical"/g)).toBe(0);
  });
  it("static index.html contains the home metadata and crawler text", () => {
    expect(tpl).toContain(`<title>${SEO_PAGES.home.title}</title>`);
    expect(tpl).toContain(`<meta name="description" content="${SEO_PAGES.home.description}" />`);
    expect(tpl).toContain(`<div id="root">${renderBody(SEO_PAGES.home)}</div>`);
  });
  it.each([SEO_PAGES.home, ...addedPages])("$path has exactly one self canonical", (page) => {
    const html = prerenderPage(tpl, page, renderBody(page));
    expect(count(html, /rel="canonical"/g)).toBe(1);
    expect(html).toContain(`<link rel="canonical" href="https://habikta-burger.com${page.path}" />`);
  });
  it("writes both static versions for every added route, the home canonical and _routes.json", () => {
    const dist = mkdtempSync(path.join(tmpdir(), "habikta-seo-"));
    try {
      writeFileSync(path.join(dist, "index.html"), tpl);
      // Run the build hook outside jsdom, where Vite's Node dependencies belong.
      execFileSync("bun", ["-e", `
        import { seoPrerender } from "./vite.config.ts";
        const hook = seoPrerender(${JSON.stringify(dist)}).closeBundle;
        if (typeof hook !== "function") throw new Error("Missing prerender build hook");
        await Reflect.apply(hook, {}, []);
      `], { cwd: process.cwd() });
      for (const page of addedPages) {
        const route = page.path.slice(1);
        const html = readFileSync(path.join(dist, route, "index.html"), "utf8");
        expect(readFileSync(path.join(dist, `${route}.html`), "utf8")).toBe(html);
        expect(count(html, /rel="canonical"/g)).toBe(1);
        expect(html).toContain(`<link rel="canonical" href="https://habikta-burger.com${page.path}" />`);
        expect(html).toContain(`<title>${page.title}</title>`);
        expect(html).toContain(`<meta name="description" content="${page.description}" />`);
        if (page === SEO_PAGES.about || page === SEO_PAGES.events) {
          expect(html).toContain(renderBody(page));
        }
      }
      const home = readFileSync(path.join(dist, "index.html"), "utf8");
      expect(count(home, /rel="canonical"/g)).toBe(1);
      expect(home).toContain('<link rel="canonical" href="https://habikta-burger.com/" />');
      expect(home).toContain(`<div id="root">${renderBody(SEO_PAGES.home)}</div>`);
      const routes = JSON.parse(readFileSync(path.join(dist, "_routes.json"), "utf8"));
      expect(routes.include).toEqual(["/*"]);
      expect(routes.exclude).toContain("/");
      expect(routes.exclude).toContain("/about");
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });
  it("/groups has exactly one self canonical on the right domain", () => {
    const html = prerenderPage(tpl, SEO_PAGES.groups, renderBody(SEO_PAGES.groups));
    expect(count(html, /rel="canonical"/g)).toBe(1);
    expect(html).toContain('<link rel="canonical" href="https://habikta-burger.com/groups" />');
    expect(html).not.toContain("yum-order-maker");
    expect(html).toContain("<title>אוכל לקבוצות בסיור בעוטף עזה | ארוחת צהריים בהבקתה, כפר מימון</title>");
    expect(html).toContain('hreflang="en" href="https://habikta-burger.com/en/groups"');
  });
  it("/en/groups is English LTR with its own canonical", () => {
    const html = prerenderPage(tpl, SEO_PAGES.groupsEn);
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain('<link rel="canonical" href="https://habikta-burger.com/en/groups" />');
  });
});
