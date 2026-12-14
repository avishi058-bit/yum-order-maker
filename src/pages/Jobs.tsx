import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle } from "lucide-react";
import heroBurger from "@/assets/hero-burger.webp";
import Seo from "@/components/Seo";
import { SEO_PAGES } from "@/seo/pages";
import JobApplicationForm from "@/components/jobs/JobApplicationForm";
import { Button } from "@/components/ui/button";

export default function Jobs() {
  return <main dir="rtl" lang="he" className="min-h-screen bg-background text-foreground px-4 py-6 sm:py-10">
    <Seo page={SEO_PAGES.jobs} />
    <div className="max-w-2xl mx-auto space-y-6">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2"><ArrowRight size={16} />חזרה לבקתה</Link>
      <header className="overflow-hidden rounded-2xl border border-border bg-card">
        <img src={heroBurger} alt="המבורגר הבקתה" className="w-full h-52 sm:h-64 object-cover" />
        <div className="p-5 sm:p-8 space-y-4">
          <p className="text-primary font-bold text-sm">המבורגר הבקתה - כפר מימון</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">דרושים עובדים תותחים</h1>
          <ul className="flex flex-wrap gap-2" aria-label="מה מחכה לכם">
            {["עבודה בשעות הערב", "משרת סטודנט", "שכר טוב", "אווירה משפחתית"].map(text => <li key={text} className="rounded-full bg-secondary px-3 py-2 text-sm">{text}</li>)}
          </ul>
        </div>
      </header>
      <JobApplicationForm />
      <footer className="text-center space-y-3 pb-10">
        <p className="text-sm text-muted-foreground">לפרטים נוספים: אבישי <a href="tel:0539311200" dir="ltr" className="underline focus-visible:outline focus-visible:outline-2">053-9311200</a></p>
        <Button asChild variant="outline" className="gap-2 rounded-full border-green text-green hover:bg-green/10"><a href="https://wa.me/972539311200" target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />וואטסאפ לאבישי</a></Button>
      </footer>
    </div>
  </main>;
}
