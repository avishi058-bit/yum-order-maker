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
        className="inline-block text-primary hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-md px-3"
        style={{ fontFamily: "'Amatic SC', 'Heebo', cursive", fontSize: "3.25rem", lineHeight: 1.1, fontWeight: 700 }}
      >
        הסיפור שלנו
        <svg
          aria-hidden="true"
          viewBox="0 0 200 14"
          className="block mx-auto mt-1 w-40 h-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        >
          <path d="M4 9 C 40 3, 70 12, 104 7 S 170 4, 196 8" />
        </svg>
      </a>
    </div>
  );
};

export default StoryLink;
