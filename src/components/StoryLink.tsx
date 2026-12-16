import { useEffect } from "react";

// Handwritten "הסיפור שלנו" link to the /story landing page, shown above the press section.
// Loads only the few glyphs it needs from the landing page's handwriting font (Amatic SC).
const FONT_ID = "story-link-font";
const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Amatic+SC:wght@700&display=swap&text=" +
  encodeURIComponent("הסיפור שלנו");

const StoryLink = () => {
  useEffect(() => {
    if (document.getElementById(FONT_ID)) return;
    const link = document.createElement("link");
    link.id = FONT_ID;
    link.rel = "stylesheet";
    link.href = FONT_HREF;
    document.head.appendChild(link);
  }, []);

  return (
    <div className="pt-10 pb-0 px-4 text-center">
      <a
        href="/story"
        className="group inline-flex flex-col items-center cursor-pointer rounded-2xl border-2 border-dashed border-primary/60 bg-primary/10 px-8 pt-2 pb-3 text-primary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary/20 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <span style={{ fontFamily: "'Amatic SC', 'Heebo', cursive", fontSize: "3.25rem", lineHeight: 1.1, fontWeight: 700 }}>
          הסיפור שלנו
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 200 14"
          className="block mx-auto w-40 h-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        >
          <path d="M4 9 C 40 3, 70 12, 104 7 S 170 4, 196 8" />
        </svg>
        <span className="mt-2 inline-flex items-center gap-2 text-base font-bold text-foreground/90">
          לקרוא איך הכל התחיל
          <span aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1">
            ←
          </span>
        </span>
      </a>
    </div>
  );
};

export default StoryLink;
