import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import heroBurger from "@/assets/hero-burger.webp";
import Seo from "@/components/Seo";
import { SEO_PAGES } from "@/seo/pages";
import JobApplicationForm from "@/components/jobs/JobApplicationForm";
import { recordJobPageEvent } from "@/lib/jobPageStats";

export default function Jobs() {
  useEffect(() => { recordJobPageEvent("view"); }, []);
  return <main dir="rtl" lang="he" className="theme-courier min-h-screen bg-background text-foreground px-4 py-6 sm:py-10">
    <Seo page={SEO_PAGES.jobs} />
    <div className="max-w-2xl mx-auto space-y-6 pb-10">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2"><ArrowRight size={16} />חזרה לבקתה</Link>
      <header className="overflow-hidden rounded-[28px] border border-[#ffe0cc] bg-[#fff7f0]">
        <img src={heroBurger} alt="המבורגר הבקתה" className="w-full h-52 sm:h-64 object-cover" />
        <div className="p-5 sm:p-8 space-y-4">
          <p className="text-primary font-bold text-sm">המבורגר הבקתה - כפר מימון</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight text-[#2b1a12]">דרושים עובדים תותחים</h1>
          <ul className="flex flex-wrap gap-2" aria-label="מה מחכה לכם">
            {["עבודה בשעות הערב", "משרת סטודנט", "שכר טוב", "אווירה משפחתית"].map(text => <li key={text} className="rounded-full border border-[#f0e6df] bg-white px-3 py-2 text-sm font-semibold">{text}</li>)}
          </ul>
        </div>
      </header>
      <JobApplicationForm />
    </div>
  </main>;
}
