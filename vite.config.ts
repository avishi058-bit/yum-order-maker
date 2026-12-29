import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "fs";
import { createHash } from "crypto";
import { componentTagger } from "lovable-tagger";
import { SEO_PAGES, SITE_URL } from "./src/seo/pages";
import { prerenderPage, prerenderStandalone, renderBody } from "./src/seo/prerender";

/** The games are plain files with fixed names, so a phone could mix an old saved script
 *  with a new page (24.12: the start screen stayed over the running game). Every script
 *  address gets a stamp of its content: a changed file is always a new address. */
function stampGameScripts(outputDirectory = path.resolve(__dirname, "dist")): Plugin {
  return {
    name: "stamp-game-scripts",
    apply: "build",
    closeBundle() {
      const dir = path.join(outputDirectory, "games-app"), page = path.join(dir, "index.html");
      if (!fs.existsSync(page)) return;
      const html = fs.readFileSync(page, "utf8").replace(/<script src="([\w-]+\.js)">/g, (_, file: string) =>
        `<script src="${file}?v=${createHash("sha256").update(fs.readFileSync(path.join(dir, file))).digest("hex").slice(0, 10)}">`);
      fs.writeFileSync(page, html);
    },
  };
}

/** Writes dist/<route>/index.html with the page's own head + crawler text. */
export function seoPrerender(outputDirectory = path.resolve(__dirname, "dist")): Plugin {
  return {
    name: "seo-prerender",
    apply: "build",
    closeBundle() {
      const dist = outputDirectory;
      const tplPath = path.join(dist, "index.html");
      if (!fs.existsSync(tplPath)) return;
      const tpl = fs.readFileSync(tplPath, "utf8");
      const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const otefBlocks = fs
        .readFileSync(path.resolve(__dirname, "src/content/otef-aza.txt"), "utf8")
        .split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
      const [otefTitle, ...otefRest] = otefBlocks;
      const otefHtml = [
        `<h1>${esc(otefTitle)} - הבקתה, המבורגר של מושבניקים</h1>`,
        ...otefRest.map((b) => (b.length < 90 && !/[.:!]$/.test(b) ? `<h2>${esc(b)}</h2>` : `<p>${esc(b)}</p>`)),
      ];
      const pages = [
        { page: SEO_PAGES.jobs, body: renderBody(SEO_PAGES.jobs) },
        { page: SEO_PAGES.home, body: renderBody(SEO_PAGES.home) },
        { page: SEO_PAGES.tractor, body: undefined },
        { page: SEO_PAGES.service, body: undefined },
        { page: SEO_PAGES.events, body: renderBody(SEO_PAGES.events) },
        { page: SEO_PAGES.about, body: renderBody(SEO_PAGES.about) },
        { page: SEO_PAGES.privacy, body: renderBody(SEO_PAGES.privacy) },
        { page: SEO_PAGES.terms, body: renderBody(SEO_PAGES.terms) },
        { page: SEO_PAGES.cookiePolicy, body: renderBody(SEO_PAGES.cookiePolicy) },
        { page: SEO_PAGES.gameRules, body: renderBody(SEO_PAGES.gameRules) },
        { page: SEO_PAGES.accessibilityStatement, body: renderBody(SEO_PAGES.accessibilityStatement) },
        { page: SEO_PAGES.otefAza, body: renderBody(SEO_PAGES.otefAza, otefHtml) },
        { page: SEO_PAGES.otefTourLunch, body: renderBody(SEO_PAGES.otefTourLunch) },
        { page: SEO_PAGES.otefTourLunchEn, body: renderBody(SEO_PAGES.otefTourLunchEn) },
        { page: SEO_PAGES.hamburgerKasherNetivot, body: renderBody(SEO_PAGES.hamburgerKasherNetivot) },
        { page: SEO_PAGES.eatEveningOtef, body: renderBody(SEO_PAGES.eatEveningOtef) },
        { page: SEO_PAGES.faq, body: renderBody(SEO_PAGES.faq) },
        { page: SEO_PAGES.ourStory, body: renderBody(SEO_PAGES.ourStory) },
      ];
      for (const { page, body } of pages) {
        // Home stays in dist/index.html (also the shell for app routes); its
        // canonical is added below.
        if (page.path === "/") continue;
        const out = path.join(dist, page.path.replace(/^\//, ""), "index.html");
        fs.mkdirSync(path.dirname(out), { recursive: true });
        const html = prerenderPage(tpl, page, body);
        fs.writeFileSync(out, html);
        // Also "<route>.html": static hosts that add a trailing slash to
        // folders (Cloudflare Pages) serve this at the exact canonical path.
        fs.writeFileSync(path.join(dist, `${page.path.replace(/^\//, "")}.html`), html);
      }

      // /groups and /en/groups: the static design page itself (no React, no iframe).
      for (const [page, file] of [[SEO_PAGES.groups, "index.html"], [SEO_PAGES.groupsEn, "en.html"]] as const) {
        const src = fs.readFileSync(path.resolve(__dirname, "public/groups-page", file), "utf8");
        const html = prerenderStandalone(src, page);
        const route = page.path.replace(/^\//, "");
        fs.mkdirSync(path.join(dist, route), { recursive: true });
        fs.writeFileSync(path.join(dist, route, "index.html"), html);
        fs.writeFileSync(path.join(dist, `${route}.html`), html);
      }

      // Home: static canonical + early fetch of the hero photo and logo (LCP).
      const assetsDir = path.join(dist, "img");
      const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
      const preloads = ["hero-burger-", "logo-"]
        .map((prefix) => assetFiles.find((f) => f.startsWith(prefix) && f.endsWith(".webp")))
        .filter(Boolean)
        .map((f) => `<link rel="preload" as="image" href="/img/${f}" fetchpriority="high" />`);
      const homeHead = [`<link rel="canonical" href="${SITE_URL}/" />`, ...preloads].join("\n    ");
      fs.writeFileSync(tplPath, tpl.replace("</head>", `    ${homeHead}\n  </head>`));

      // Cloudflare Pages: run functions/[[path]].js (real 404 for unknown paths)
      // only for paths that are not static files, so assets never invoke it.
      // /__l5e/* must NOT be excluded: functions/__l5e/[[path]].js serves the
      // menu photos uploaded in Lovable (crispy chicken and others).
      const exclude = ["/"];
      for (const entry of fs.readdirSync(dist, { withFileTypes: true })) {
        if (entry.name.startsWith("_")) continue;
        if (entry.name === "assets") continue; // checked by the function, see there
        if (entry.isDirectory()) exclude.push(`/${entry.name}`, `/${entry.name}/*`);
        else if (entry.name !== "index.html") exclude.push(`/${entry.name}`);
      }
      if (exclude.length > 99) throw new Error(`_routes.json: ${exclude.length} excludes, Cloudflare allows 100 rules`);
      fs.writeFileSync(path.join(dist, "_routes.json"), JSON.stringify({ version: 1, include: ["/*"], exclude }, null, 2));
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger(), seoPrerender(), stampGameScripts()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
  },
  build: {
    // Split vendor libraries into separate chunks so the initial customer page
    // doesn't have to download admin/kitchen-only deps (framer, charts, etc.).
    // Heavy libs (html2canvas, jspdf) stay dynamic-imported at their call sites.
    rollupOptions: {
      output: {
        // Scripts and styles in /assets go through functions/[[path]].js (a missing one is a real 404 there);
        // pictures and fonts are in /img, served directly.
        assetFileNames: (a) => (a.names?.[0] ?? a.name ?? "").endsWith(".css") ? "assets/[name]-[hash][extname]" : "img/[name]-[hash][extname]",
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          "query-vendor": ["@tanstack/react-query"],
          "ui-radix": [
            "@radix-ui/react-dialog",
            "@radix-ui/react-dropdown-menu",
            "@radix-ui/react-popover",
            "@radix-ui/react-select",
            "@radix-ui/react-tabs",
            "@radix-ui/react-toast",
            "@radix-ui/react-tooltip",
          ],
          "motion": ["framer-motion"],
          "supabase": ["@supabase/supabase-js"],
        },
      },
    },
  },
}));
