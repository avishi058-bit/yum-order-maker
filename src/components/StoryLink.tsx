import { stillMotion } from "@/lib/stillMotion";
import { useEffect, useRef, useState } from "react";

// Handwritten "הסיפור שלנו" link to the /story landing page, shown above the press section.
// Loads only the few glyphs it needs from the landing page's handwriting font (Amatic SC).
const FONT_ID = "story-link-font";
const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Amatic+SC:wght@700&display=swap&text=" +
  encodeURIComponent("הסיפור שלנו");

// A small drawn hand "writes" the title once, right to left, when the link comes into view.
const WRITE_CSS = `
@keyframes story-write{from{clip-path:inset(-20% 0 -20% 100%)}to{clip-path:inset(-20% 0 -20% 0)}}
@keyframes story-hand{0%{left:100%;opacity:1}8%{transform:translateY(-3px)}20%{transform:translateY(3px)}32%{transform:translateY(-2px)}44%{transform:translateY(3px)}56%{transform:translateY(-3px)}68%{transform:translateY(2px)}80%{transform:translateY(-2px)}88%{left:0;opacity:1;transform:translateY(0)}100%{left:0;opacity:0}}
.story-title[data-write="armed"] .story-text{clip-path:inset(-20% 0 -20% 100%)}
.story-title[data-write="play"] .story-text{animation:story-write 1.6s linear forwards}
.story-hand{position:absolute;top:50%;width:80px;height:auto;margin:-21px 0 0 0;pointer-events:none;opacity:0;left:100%}
.story-title[data-write="play"] .story-hand{animation:story-hand 1.9s linear forwards}
`;

const StoryLink = () => {
  const titleRef = useRef<HTMLSpanElement>(null);
  const [write, setWrite] = useState<"off" | "armed" | "play">("off");

  useEffect(() => {
    const el = titleRef.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (stillMotion()) return;
    setWrite("armed");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setWrite("play");
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (document.getElementById(FONT_ID)) return;
    const link = document.createElement("link");
    link.id = FONT_ID;
    link.rel = "stylesheet";
    link.href = FONT_HREF;
    document.head.appendChild(link);
  }, []);

  return (
    <div className="pt-10 pb-8 px-4 text-center">
      <style>{WRITE_CSS}</style>
      <a
        href="/story"
        className="group inline-flex max-w-full flex-col items-center cursor-pointer rounded-2xl border-2 border-dashed border-primary/60 bg-primary/10 px-8 pt-2 pb-3 text-primary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:bg-primary/20 hover:shadow-md active:translate-y-0 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <span
          ref={titleRef}
          data-write={write}
          className="story-title relative inline-block"
          style={{ fontFamily: "'Amatic SC', 'Heebo', cursive", fontSize: "3.25rem", lineHeight: 1.1, fontWeight: 700 }}
        >
          <span className="story-text inline-block">הסיפור שלנו</span>
          {write !== "off" && <img src="/hand-pencil.webp" alt="" aria-hidden="true" className="story-hand" />}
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
