import { useEffect, useState } from "react";
import Seo from "@/components/Seo";
import { SEO_PAGES } from "@/seo/pages";

/**
 * Groups landing page (/groups, /en/groups).
 * The page is a self-contained static design in public/groups-page/
 * (GSAP + Lenis animations). In production the build writes it straight to
 * dist/groups/index.html and dist/en/groups/index.html with its SEO head
 * (vite.config.ts, prerenderStandalone), so visitors and search engines get the
 * page itself, without React or an iframe.
 * This component only runs when the app navigates to /groups internally: in
 * production it loads that static page; in development (no build step), or if
 * the static file is missing, it shows the design file in a frame, as before.
 * Rollback: point the /groups route in App.tsx back to ./pages/GroupsLegacy
 * (and /en/groups back to ./pages/GroupsEn).
 */
const RELOAD_KEY = "groups-static-reload";

/** Load the static page once; if we land back here within 10s, the static file is missing - show the frame instead. */
const shouldLoadStatic = (): boolean => {
  if (!import.meta.env.PROD || typeof window === "undefined") return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last < 10_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  return true;
};

const Groups = ({ lang = "he" }: { lang?: "he" | "en" }) => {
  const page = lang === "en" ? SEO_PAGES.groupsEn : SEO_PAGES.groups;
  const hash = typeof window !== "undefined" && /^#[a-z-]+$/.test(window.location.hash) ? window.location.hash : "";
  const [loadStatic] = useState(shouldLoadStatic);

  useEffect(() => {
    if (loadStatic) {
      window.location.replace(page.path + window.location.search + hash);
      return;
    }
    const html = document.documentElement;
    const prevHtml = html.style.overflow;
    const prevBody = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, [loadStatic, page.path, hash]);

  if (loadStatic) return <Seo page={page} />;
  return (
    <>
      <Seo page={page} />
      <h1 className="sr-only">{page.title}</h1>
      <iframe
        src={(lang === "en" ? "/groups-page/en.html" : "/groups-page/index.html") + hash}
        title={lang === "en" ? "HaBikta Burger - group lunch stop" : "המבורגר הבקתה - עצירת צהריים לקבוצות"}
        className="fixed inset-0 z-40 h-[100dvh] w-full border-0 bg-[#f4e4d0]"
        allow="autoplay; fullscreen"
      />
    </>
  );
};

export default Groups;
