import Seo from "@/components/Seo";
import { SEO_PAGES, type SeoPage } from "@/seo/pages";
import heroBurger from "@/assets/hero-burger.webp";

/** Hebrew SEO article pages. All text lives in SEO_PAGES (src/seo/pages.ts). */
type ArticleKey = "hamburgerKasherNetivot" | "eatEveningOtef" | "faq" | "ourStory";

const ArticlePage = ({ pageKey }: { pageKey: ArticleKey }) => {
  const page: SeoPage = SEO_PAGES[pageKey];
  const Cta = () => (
    <div className="flex flex-col sm:flex-row gap-3">
      <a
        href="https://wa.me/972584633555"
        target="_blank"
        rel="noopener noreferrer"
        className="flex-1 rounded-2xl bg-primary text-primary-foreground p-4 text-center text-lg font-black hover:opacity-90"
      >
        דברו איתנו בוואטסאפ
      </a>
      <a href="tel:0584633555" className="flex-1 rounded-2xl border border-border bg-card p-4 text-center text-lg font-black hover:opacity-90">
        058-4633555
      </a>
    </div>
  );
  return (
    <main className="min-h-screen bg-background py-8 px-4" dir="rtl" lang="he">
      <Seo page={page} />
      <article className="max-w-3xl mx-auto space-y-5 text-foreground/90 leading-relaxed">
        <h1 className="text-3xl font-black text-foreground">{page.h1}</h1>
        <img src={heroBurger} alt="המבורגר בהבקתה" className="w-full max-h-80 object-cover rounded-2xl" loading="eager" />
        {page.intro && <p className="text-lg">{page.intro}</p>}
        <Cta />
        {(page.sections ?? []).map((s, i) => (
          <section key={i} className="space-y-3">
            {s.h2 && <h2 className="text-xl font-bold text-foreground pt-4">{s.h2}</h2>}
            {s.paragraphs.map((p) => (
              <p key={p} className={s.h2 ? undefined : "font-bold"}>{p}</p>
            ))}
          </section>
        ))}
        {page.faq && (
          <dl className="space-y-4">
            {page.faq.map((f) => (
              <div key={f.q} className="rounded-2xl border border-border bg-card p-4">
                <dt className="font-bold text-foreground">{f.q}</dt>
                <dd className="mt-1">{f.a}</dd>
              </div>
            ))}
          </dl>
        )}
        <Cta />
        <div className="pt-4 flex flex-wrap gap-6 font-bold">
          {(page.links ?? []).map((l) => (
            <a key={l.href} href={l.href} className="text-primary hover:underline">{l.label}</a>
          ))}
          <a href="/" className="text-primary hover:underline">לתפריט ולהזמנה</a>
        </div>
      </article>
    </main>
  );
};

export default ArticlePage;
