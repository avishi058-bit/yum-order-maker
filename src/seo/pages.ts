/**
 * Single source of truth for public-page SEO (title, description, canonical,
 * hreflang, JSON-LD, static crawler text). Used both at runtime (<Seo />) and
 * by the build-time prerender plugin in vite.config.ts - so keep this file
 * free of asset imports and "@/..." aliases.
 */
export const SITE_URL = "https://habikta-burger.com";

export type Faq = { q: string; a: string; img?: { src: string; alt: string; width: number; height: number } };
export type Section = { h2: string; paragraphs: string[] };

export interface SeoPage {
  path: string;
  lang: "he" | "en";
  title: string;
  description: string;
  alternates?: { hreflang: string; path: string }[];
  /** Picture for link previews (WhatsApp and the like), 1200x630. Without it: the logo. */
  image?: string;
  jsonLd?: unknown;
  /** Visible-on-load crawler text, rendered into #root before React mounts. */
  h1?: string;
  intro?: string;
  sections?: Section[];
  faq?: Faq[];
  links?: { href: string; label: string }[];
}

export const GROUPS_FAQ_HE: Faq[] = [
  {
    q: "איפה אוכלים צהריים בסיור בעוטף?",
    a: "הבקתה בכפר מימון (תושיה), ליד נתיבות, נמצאת בלב מסלול הסיור בעוטף. מתאמים מראש בוואטסאפ, יש חניה צמודה לאוטובוסים, והשולחנות מוכנים כשהקבוצה מגיעה.",
  },
  {
    q: "מה גודל הקבוצה המינימלי והמקסימלי?",
    a: "קבוצה אצלנו מוגדרת מ-20 משתתפים ומעלה, ובהזמנה מראש אנחנו נערכים לאירוח והסעדה של עד 200 איש. קיבולת הישיבה הרגילה של הבקתה היא כ-35 איש, ולכן קבוצות גדולות יותר מקבלות היערכות מיוחדת בהתאם לגודל הקבוצה, מזג האוויר וסגנון האירוח שנבחר.",
  },
  {
    q: "מהו מינימום ההזמנה לקבוצה?",
    a: "מינימום ההזמנה לקבוצה הוא 2,000 ₪ כולל מע״מ. המסלולים מתומחרים לפי אדם ומאפשרים לבחור מראש את רמת האירוח בהתאם לתקציב ולצרכים של הקבוצה.",
  },
  {
    q: "כמה זמן מראש צריך להזמין?",
    a: "עדיף לפחות 3 ימים לפני מועד הסיור. גם אם נשאר פחות זמן שווה לשאול, ולפעמים זה מסתדר.",
  },
  {
    q: "כמה זמן לוקחת עצירת האוכל לקבוצה?",
    a: "כאשר קבוצה ממהרת והכול מתואם מראש, ניתן לסיים אצלנו עצירת אוכל מלאה בתוך כ-30-45 דקות ולהמשיך לתחנה הבאה בסיור.",
  },
  {
    q: "איפה האוטובוס עוצר?",
    a: "יש חניה צמודה לבקתה ל-3-4 אוטובוסים, כך שהמשתתפים יורדים ממש ליד המקום.",
  },
  {
    q: "באילו ימים מקבלים קבוצות?",
    a: "בשעות הצהריים, בכל ימות השבוע כולל שישי. בשבת ובחגים סגור.",
  },
  {
    q: "איך משלמים?",
    a: "מקדמה של 15% מעלות האירוע, באשראי או בהעברה בנקאית. את היתרה אפשר לשלם בהעברה בנקאית או בצ'ק של חברה. מוציאים חשבונית מס. אנחנו לא עובדים בשוטף פלוס.",
  },
  {
    q: "מה מדיניות הביטול?",
    a: "אפשר לבטל בלי חיוב עד 3 ימי עסקים לפני האירוע. ביטול מאוחר יותר, בלי דחייה למועד אחר, מחויב בגובה המקדמה (15%).",
  },
  {
    q: "מה קורה כשיורד גשם?",
    a: "האזור המקורה מכיל עד 30 איש. לקבוצות גדולות יותר אפשר לשכור מבנה במושב בתוספת תשלום.",
  },
  {
    q: "מה עם הנהג והמדריך?",
    a: "בקבוצה של 60 איש ומעלה הארוחה לנהג ולמדריך בחצי מחיר.",
  },
  {
    q: "האם המקום כשר?",
    a: "כן. הבקתה בכשרות רגילה בהשגחת רבנות שדות נגב, ותעודת הכשרות מופיעה כאן. קציצת ההמבורגר עשויה מבשר חלק רבנות והירקות מגוש קטיף. התעודה היא כשרות רגילה ולא חלק, כי תוספת הרוסטביף (לבחירה) אינה מבשר חלק.",
    img: { src: "img/kosher-certificate.webp", alt: "תעודת הכשרות של הבקתה - רבנות שדות נגב", width: 480, height: 721 },
  },
  {
    q: "יש אפשרויות צמחוניות, טבעוניות או ללא גלוטן?",
    a: "קיימת אפשרות להמבורגר צמחוני/טבעוני, אך הוא מוכן על אותה פלנצ׳ה של הבשר. קיימת גם אפשרות ללחמנייה ללא גלוטן, אך ההכנה נעשית בסביבה שבה קיים גלוטן. לקבוצות עם רגישויות או העדפות מיוחדות מומלץ לעדכן אותנו מראש.",
  },
  {
    q: "האם המקום נגיש?",
    a: "הגישה למקום אפשרית גם עבור אדם בכיסא גלגלים ברובה, אך קיימת מדרגה קטנה ולכן אין להציג את המקום כנגיש באופן מלא ללא בדיקה פרטנית של צורכי הקבוצה. במקום קיימים שני תאי שירותים - לנשים ולגברים.",
  },
];

export const GROUPS_SECTIONS_HE: Section[] = [
  {
    h2: "ארוחת צהריים לקבוצות בסיור בעוטף",
    paragraphs: [
      "עצירת אוכל שמשתלבת במסלול: אנחנו עובדים בתיאום צמוד עם המדריך או המארגן, יודעים כמה אנשים מגיעים ומתי, והמטבח נערך מראש לשעת ההגעה. השולחנות מוכנים במתכונת שוק כשהאוטובוס נחה, ולקבוצות שממהרות אפשר לסיים עצירה של כ-30-45 דקות ולהמשיך בסיור.",
    ],
  },
  {
    h2: "איפה לאכול בסיור בעוטף - ליד הנובה ותקומה",
    paragraphs: [
      "הבקתה נמצאת בכפר מימון (תושיה) שבמועצה האזורית שדות נגב, במרחק נסיעה קצר מאתר הנובה, מתקומה וממגרש המכוניות השרופות. יש חניה קרובה ונוחה לאוטובוסים, מדשאות, עצים וסככה מקורה.",
    ],
  },
  {
    h2: "מסעדה לקבוצות ומשלחות בעוטף עזה",
    paragraphs: [
      "בהזמנה מראש אנחנו נערכים לאירוח והסעדה של קבוצות ומשלחות של עד 200 איש, כולל הוצאה של כמות גדולה של המבורגרים בזמן קצר. קבוצה מוגדרת מ-20 משתתפים, ומינימום ההזמנה הוא 2,000 ₪ כולל מע״מ.",
      "המסלולים מתומחרים לפי אדם ולפי תקציב - מארוחת המבורגר קלאסית, דרך מסלולים מורחבים ו״הכל כלול״, ועד מסלול בשרים מלא עם אנטריקוט, פיקניה, עראיס וקבבים.",
    ],
  },
  {
    h2: "מסלולים ומחירים לקבוצות (לאדם, כולל מע״מ)",
    paragraphs: [
      "המסלול הקלאסי - 69 ₪ לאדם: המבורגר, צ׳יפס, ירקות טריים (חסה, עגבנייה, בצל, חמוצים) ורטבים בסקוויזרים.",
      "המסלול המשודרג - 82 ₪ לאדם: המבורגר, צ׳יפס, טבעות בצל ווופל צ׳יפס, פחית שתייה קרה וכד מים קרים עם קרח.",
      "המסלול המפנק - 109 ₪ לאדם: שילוב מטוגנים עשיר, פחית וכד מים, תוספות שולחן (בצל מטוגן, ריבת בצל, פלפלים, שום קונפי) וסלט פירות עונתיים לקינוח.",
      "הכל כלול - 139 ₪ לאדם: פתיחה של סוכריות עראיס על טחינה, שילוב מטוגנים מלא, שתייה חופשית, תוספות שולחן כולל ביצת עין, וסלט פירות.",
      "מסלול הבשרים - 250 ₪ לאדם: כחצי ק״ג בשר לאדם - אנטריקוט, פיקניה, חצאי עראיס, קבבים, לבבות עוף ופרגית, עם מטוגנים, צ׳ימיצ׳ורי, סלטים ושתייה.",
      "קבוצה מ-20 משתתפים, עד 200 בהזמנה מראש, מינימום הזמנה 2,000 ₪ כולל מע״מ. יש חלופות לצמחונים וללא גלוטן. תיאום בוואטסאפ או בטלפון: 058-4633555.",
    ],
  },
];

export const GROUPS_FAQ_EN: Faq[] = [
  {
    q: "Where can a group eat lunch on a Gaza Envelope tour?",
    a: "HaBikta is in Kfar Maimon (Tushiya), near Netivot, right on the Gaza Envelope tour route. Book ahead on WhatsApp, the bus parks right next to us, and the tables are set when your group arrives.",
  },
  {
    q: "What group sizes do you host?",
    a: "Groups start at 20 people, and with advance booking we can host and feed up to 200. Our regular seating is about 35, so larger groups get a dedicated setup based on size, weather and the style of hosting you choose.",
  },
  {
    q: "Is there a minimum order?",
    a: "The minimum for a group is ₪2,000 including VAT. Menus are priced per person, so the guide or organizer can pick the level of hospitality that fits the budget.",
  },
  {
    q: "How far in advance should we book?",
    a: "Ideally at least 3 days before your tour. If it's sooner, ask us anyway - it can often be arranged.",
  },
  {
    q: "How long does the lunch stop take?",
    a: "When everything is arranged in advance, a group in a hurry can finish a full meal in about 30-45 minutes and move on to the next stop.",
  },
  {
    q: "Where does the bus park?",
    a: "Right next to us, with room for 3-4 buses.",
  },
  {
    q: "Which days do you host groups?",
    a: "At lunchtime, every day including Friday. Closed on Shabbat and Jewish holidays.",
  },
  {
    q: "How do we pay?",
    a: "A 15% deposit by credit card or bank transfer. The balance can be paid by bank transfer or company check. A tax invoice is issued. We don't work with net-payment terms.",
  },
  {
    q: "What is the cancellation policy?",
    a: "Free cancellation up to 3 business days before the event. Later cancellations that are not rescheduled are charged the 15% deposit.",
  },
  {
    q: "What if it rains?",
    a: "Our covered area seats up to 30. For larger groups, a building in the moshav can be rented for an extra fee.",
  },
  {
    q: "What about the driver and guide?",
    a: "For groups of 60 or more, the driver's and guide's meals are half price.",
  },
  {
    q: "Is the food kosher?",
    a: "Yes. HaBikta is regular kosher under the Sdot Negev rabbinate - the certificate is shown here. The burger patty is glatt (chalak) beef and the vegetables are from Gush Katif. The certificate is regular kosher, not glatt, because the optional roast-beef topping is not glatt.",
    img: { src: "img/kosher-certificate.webp", alt: "HaBikta kosher certificate - Sdot Negev rabbinate", width: 480, height: 721 },
  },
  {
    q: "Do you have vegetarian, vegan or gluten-free options?",
    a: "There is a vegetarian/vegan burger, cooked on the same griddle as the meat, and a gluten-free bun prepared in an environment where gluten is present. Please let us know about dietary needs in advance.",
  },
  {
    q: "Is the place accessible?",
    a: "Most of the site is reachable by wheelchair, but there is a small step, so please check your group's specific needs with us. There are separate restrooms for women and men.",
  },
];

export const GROUPS_SECTIONS_EN: Section[] = [
  {
    h2: "Group lunch on a Gaza Envelope tour",
    paragraphs: [
      "A lunch stop that fits your itinerary: we coordinate closely with the guide or organizer, know how many people are coming and when, and the kitchen gets ready for your arrival time. Tables are set family-style as the bus pulls in, and a group in a hurry can be done in about 30-45 minutes.",
    ],
  },
  {
    h2: "Where to eat near the Nova site and Tkuma",
    paragraphs: [
      "We are in Kfar Maimon (Tushiya) in the Sdot Negev Regional Council, a short drive from the Nova festival site, Tkuma and the burnt-cars memorial site. There is convenient bus parking right next to us, lawns, shade trees and a covered pergola.",
    ],
  },
  {
    h2: "A restaurant for groups and delegations in the Otef",
    paragraphs: [
      "With advance booking we host groups and delegations of up to 200 people. We've welcomed groups from the US, Canada and China. Groups start at 20 people, with a ₪2,000 minimum including VAT.",
      "Menus are priced per person and by budget - from a classic burger meal, through extended and all-inclusive menus, to a full grill menu with entrecôte, picanha, arayes and kebabs.",
    ],
  },
  {
    h2: "Group menus and prices (per person, VAT included)",
    paragraphs: [
      "Classic - ₪69 per person: burger, fries, fresh vegetables (lettuce, tomato, onion, pickles) and squeeze-bottle sauces.",
      "Upgraded - ₪82 per person: burger, fries, onion rings and waffle fries, a cold canned drink and a jug of iced water.",
      "Premium - ₪109 per person: a rich mix of fries, a drink and iced water, table extras (fried onion, onion jam, peppers, garlic confit) and seasonal fruit salad.",
      "All inclusive - ₪139 per person: arayes bites on tahini to start, the full fries mix, unlimited soft drinks, table extras including a fried egg, and fruit salad.",
      "Meat feast - ₪250 per person: about half a kilo of meat per person - entrecôte, picanha, arayes, kebabs, chicken hearts and chicken thigh, with fries, chimichurri, salads and drinks.",
      "Groups from 20 people, up to 200 with advance booking, ₪2,000 minimum including VAT. Vegetarian and gluten-free alternatives available. Book on WhatsApp or call: +972-58-463-3555.",
    ],
  },
];

const ADDRESS_HE = {
  "@type": "PostalAddress",
  streetAddress: "דרך ערבי נחל 21",
  addressLocality: "תושיה (כפר מימון)",
  addressRegion: "מועצה אזורית שדות נגב",
  postalCode: "8523000",
  addressCountry: "IL",
};

const GEO = { "@type": "GeoCoordinates", latitude: 31.4347276, longitude: 34.5416983 };
const SAME_AS = [
  "https://www.instagram.com/habikta_burgers/",
  "https://www.tiktok.com/@habikta",
];
const AREA_SERVED = ["עוטף עזה", "Gaza Envelope", "שדות נגב", "כפר מימון", "תושיה", "תקומה", "אתר הנובה", "Nova festival site"];
const GROUPS_AREA_SERVED = ["עוטף עזה", "Gaza Envelope", "שדות נגב", "כפר מימון", "תושיה", "נתיבות", "שדרות"];
const GROUP_MENUS = [
  { name: "המסלול הקלאסי / Classic", price: 69 },
  { name: "המסלול המשודרג / Upgraded", price: 82 },
  { name: "המסלול המפנק / Premium", price: 109 },
  { name: "הכל כלול / All inclusive", price: 139 },
  { name: "מסלול הבשרים / Meat feast", price: 250 },
];
const groupOffers = {
  "@type": "OfferCatalog",
  name: "Group lunch menus / מסלולי אירוח לקבוצות",
  itemListElement: GROUP_MENUS.map((m) => ({
    "@type": "Offer",
    name: m.name,
    price: m.price,
    priceCurrency: "ILS",
    eligibleQuantity: { "@type": "QuantitativeValue", minValue: 20, maxValue: 200, unitText: "people" },
    priceSpecification: { "@type": "UnitPriceSpecification", price: m.price, priceCurrency: "ILS", unitText: "per person", valueAddedTaxIncluded: true },
  })),
};

const faqLd = (faq: Faq[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

export const SITE_FAQ_HE: Faq[] = [
  { q: "האם הבקתה כשרה?", a: "כן. הבקתה כשרה בהשגחת הרבנות המקומית שדות נגב." },
  { q: "איפה הבקתה נמצאת?", a: "דרך ערבי נחל 21, תושיה (כפר מימון), מועצה אזורית שדות נגב, כמה דקות נסיעה מנתיבות." },
  { q: "מה שעות הפתיחה?", a: "ראשון עד רביעי 19:00-23:00. חמישי 19:00-23:30. מוצאי שבת 19:30-00:30. שישי סגור." },
  { q: "האם פתוח בשבת?", a: "לא. פתוחים במוצאי שבת מ-19:30." },
  { q: "אפשר להגיע עם קבוצה?", a: "כן. בצהריים אנחנו מארחים קבוצות בתיאום מראש, מ-20 עד 200 איש, עם שולחנות שוק שמוכנים לפני שהקבוצה מגיעה." },
  { q: "כמה זמן לוקחת עצירה של קבוצה?", a: "לקבוצה שממהרת אפשר לתכנן עצירה של 30-45 דקות." },
  { q: "יש חניה לאוטובוסים?", a: "כן, יש חניה לאוטובוסים בקרבת מקום." },
  { q: "יש מינימום הזמנה לקבוצות?", a: "כן, מינימום הזמנה לקבוצה הוא 2,000 ₪ כולל מע\"מ." },
  { q: "יש אפשרויות לצמחונים ולטבעונים?", a: "כן, יש חלופות לצמחונים ולטבעונים." },
  { q: "יש אפשרות ללא גלוטן?", a: "יש לחמנייה ללא גלוטן. ההכנה נעשית בסביבה משותפת." },
  { q: "יש ישיבה מקורה ושירותים?", a: "יש סככה מקורה, ישיבה בחוץ ושני תאי שירותים." },
  { q: "איך מזמינים?", a: "דרך האתר habikta-burger.com, בטלפון או בוואטסאפ 058-4633555." },
];

const TOUR_LUNCH_ALTERNATES = [
  { hreflang: "he", path: "/otef-tour-lunch" },
  { hreflang: "en", path: "/en/otef-tour-lunch" },
  { hreflang: "x-default", path: "/otef-tour-lunch" },
];

const GROUPS_ALTERNATES = [
  { hreflang: "he", path: "/groups" },
  { hreflang: "en", path: "/en/groups" },
  { hreflang: "x-default", path: "/groups" },
];

export const SEO_PAGES = {
  jobs: {
    path: "/jobs",
    lang: "he",
    title: "דרושים - המבורגר הבקתה כפר מימון",
    description: "רוצים לעבוד בבקתה בכפר מימון? עבודה בשעות הערב, משרת סטודנט, שכר טוב ואווירה משפחתית. השאירו פרטים, זמינות לעבודה ועיסוק נוסף ונחזור אליכם.",
    h1: "דרושים עובדים תותחים",
    intro: "המבורגר הבקתה - כפר מימון. עבודה בשעות הערב, משרת סטודנט, שכר טוב ואווירה משפחתית. השאירו פרטים ונחזור אליכם.",
    links: [{ href: "/privacy", label: "מדיניות פרטיות" }],
  },
  hamburgerKasherNetivot: {
    path: "/hamburger-kasher-netivot",
    lang: "he",
    title: "המבורגר כשר ליד נתיבות ושדרות | הבקתה בכפר מימון",
    description: "הבקתה - המבורגר של מושבניקים: פודטראק המבורגרים כשר בכפר מימון (תושיה), כמה דקות מנתיבות. ישיבה בחוץ, בירה קרה ואווירה כפרית.",
    h1: "המבורגר כשר ליד נתיבות: הבקתה בכפר מימון",
    intro: "מחפשים המבורגר כשר באזור נתיבות ושדרות? הבקתה - המבורגר של מושבניקים נמצאת בכפר מימון (תושיה), כמה דקות נסיעה מנתיבות. זה פודטראק כפרי בלב המושב, עם ישיבה בחוץ, תמרורים ופריטי וינטג' בכל פינה, בירה קרה ואווירה טובה.",
    sections: [
      { h2: "כשרות", paragraphs: ["הבקתה כשרה בהשגחת הרבנות המקומית שדות נגב."] },
      { h2: "מה אוכלים", paragraphs: ["המבורגרים, צ'יפס ותוספות. יש גם חלופות לצמחונים ולחמנייה ללא גלוטן. ההכנה נעשית בסביבה משותפת."] },
      { h2: "שעות פתיחה", paragraphs: ["ראשון עד רביעי 19:00-23:00. חמישי 19:00-23:30. מוצאי שבת 19:30-00:30. שישי סגור."] },
      { h2: "איך מגיעים", paragraphs: ["דרך ערבי נחל 21, תושיה (כפר מימון), מועצה אזורית שדות נגב. בוויז מחפשים \"הבקתה המבורגר של מושבניקים\"."] },
      { h2: "מגיעים עם קבוצה?", paragraphs: ["בצהריים אנחנו מארחים קבוצות בתיאום מראש, מ-20 עד 200 איש."] },
    ],
    links: [{ href: "/groups", label: "לדף הקבוצות ←" }],
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: 'המבורגר כשר ליד נתיבות: הבקתה בכפר מימון',
      inLanguage: "he",
      url: `${SITE_URL}/hamburger-kasher-netivot`,
      image: `${SITE_URL}/icons/icon-512.png`,
      author: { "@type": "Organization", name: "המבורגר הבקתה", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "המבורגר הבקתה", logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/icon-512.png` } },
      datePublished: "2026-12-03",
    },
  },
  eatEveningOtef: {
    path: "/eat-evening-otef",
    lang: "he",
    title: "איפה לאכול בערב בעוטף עזה | הבקתה - המבורגר של מושבניקים",
    description: "מקום לאכול בערב בעוטף: פודטראק המבורגרים כשר בכפר מימון, פתוח לתושבים, למילואימניקים ולתיירים. שעות, כתובת וכשרות.",
    h1: "איפה לאכול בערב בעוטף עזה",
    intro: "בערבים הבקתה פתוחה לכולם. זה מקום מפגש בין תושבי האזור, מילואימניקים שמשרתים בעוטף ותיירים שהגיעו לשמוע ולראות.",
    sections: [
      { h2: "איך זה התחיל", paragraphs: ["הבקתה התחילה בתקופת הקורונה, כשאבישי שלזינגר התחיל למכור המבורגרים בחצר של ההורים בכפר מימון. היום זה פודטראק כפרי בלב המושב, עם תמרורים ופריטי וינטג' בכל פינה, המבורגר טוב, בירות ואווירה טובה. כחודש אחרי 7 באוקטובר חזרנו לפתוח כדי להכיל את המילואימניקים והחיילים באזור, והחיבור הזה נשאר איתנו."] },
      { h2: "מה מחכה לכם", paragraphs: ["ישיבה בחוץ ובסככה מוצלת, מוזיקה טובה ובירה קרה. כשר בהשגחת הרבנות המקומית שדות נגב, עם חלופות לצמחונים וללא גלוטן."] },
      { h2: "שעות וכתובת", paragraphs: ["ראשון עד רביעי 19:00-23:00. חמישי 19:00-23:30. מוצאי שבת 19:30-00:30. שישי סגור.", "דרך ערבי נחל 21, תושיה (כפר מימון)."] },
    ],
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: 'איפה לאכול בערב בעוטף עזה',
      inLanguage: "he",
      url: `${SITE_URL}/eat-evening-otef`,
      image: `${SITE_URL}/icons/icon-512.png`,
      author: { "@type": "Organization", name: "המבורגר הבקתה", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "המבורגר הבקתה", logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/icon-512.png` } },
      datePublished: "2026-12-03",
    },
  },
  faq: {
    path: "/faq",
    lang: "he",
    title: "שאלות נפוצות | הבקתה - המבורגר של מושבניקים, כפר מימון",
    description: "כל מה שצריך לדעת על הבקתה: כשרות, שעות פתיחה, כתובת, קבוצות, חניה לאוטובוסים, צמחוני וללא גלוטן.",
    h1: "שאלות נפוצות",
    faq: SITE_FAQ_HE,
    jsonLd: [{
      "@context": "https://schema.org",
      "@type": "Article",
      headline: 'שאלות נפוצות',
      inLanguage: "he",
      url: `${SITE_URL}/faq`,
      image: `${SITE_URL}/icons/icon-512.png`,
      author: { "@type": "Organization", name: "המבורגר הבקתה", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "המבורגר הבקתה", logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/icon-512.png` } },
      datePublished: "2026-12-03",
    }, faqLd(SITE_FAQ_HE)],
  },
  ourStory: {
    path: "/our-story",
    lang: "he",
    title: "הסיפור של הבקתה | המבורגר של מושבניקים מכפר מימון",
    description: "איך מכירת המבורגרים בחצר בכפר מימון הפכה לפודטראק שמחבר בין תושבי העוטף, מילואימניקים ותיירים.",
    h1: "הסיפור של הבקתה",
    intro: "הבקתה התחילה בתקופת הקורונה, כשהתחלתי למכור המבורגרים בחצר של ההורים בכפר מימון. היום זה פודטראק כפרי בלב המושב, עם תמרורים ופריטי וינטג' בכל פינה, המבורגר טוב, בירות ואווירה טובה. כחודש אחרי 7 באוקטובר חזרנו לפתוח כדי להכיל את המילואימניקים והחיילים באזור, והחיבור הזה נשאר איתנו. בערבים אנחנו פתוחים לכולם: מקום מפגש בין תושבי האזור, מילואימניקים שמשרתים ותיירים שהגיעו לעוטף לשמוע ולראות. בצהריים אנחנו מארחים קבוצות בסיורים בעוטף, עד 200 איש, עם שולחנות שוק מפנקים שמוכנים לשנייה שהקבוצה מגיעה.",
    sections: [{ h2: "", paragraphs: ["אבישי שלזינגר, הבעלים"] }],
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: 'הסיפור של הבקתה',
      inLanguage: "he",
      url: `${SITE_URL}/our-story`,
      image: `${SITE_URL}/icons/icon-512.png`,
      author: { "@type": "Organization", name: "המבורגר הבקתה", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "המבורגר הבקתה", logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/icon-512.png` } },
      datePublished: "2026-12-03",
    },
  },

  groups: {
    path: "/groups",
    lang: "he",
    title: "אוכל לקבוצות בסיור בעוטף עזה | ארוחת צהריים בהבקתה, כפר מימון",
    description:
      "מארגנים סיור בעוטף? הבקתה בכפר מימון, ליד נתיבות - ארוחת צהריים לקבוצות ומשלחות. עד 200 איש בתיאום מראש, כשר, עצירה של 30-45 דק'. דברו איתנו בוואטסאפ.",
    alternates: GROUPS_ALTERNATES,
    h1: "המקום לאכול בו בסיור בעוטף",
    intro: "אירוח קבוצות, משלחות וסיורים - עד 200 איש, בתיאום מראש, בלי לשבור את לוח הזמנים.",
    sections: GROUPS_SECTIONS_HE,
    faq: GROUPS_FAQ_HE,
    links: [
      { href: "/otef-aza", label: "המבורגר בעוטף עזה" },
      { href: "/", label: "לתפריט ולהזמנה" },
    ],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Restaurant",
        name: "הבקתה - המבורגר של מושבניקים",
        description:
          "מסעדת המבורגרים כשרה בכפר מימון שבמועצה האזורית שדות נגב, בלב עוטף עזה, המארחת קבוצות, משלחות וסיורים בתיאום מראש.",
        url: `${SITE_URL}/groups`,
        "@id": `${SITE_URL}/#restaurant`,
        hasMap: "https://www.google.com/maps?q=31.4347276,34.5416983",
        telephone: "+972584633555",
        logo: `${SITE_URL}/icons/icon-512.png`,
        image: `${SITE_URL}/icons/icon-512.png`,
        geo: GEO,
        sameAs: SAME_AS,
        areaServed: GROUPS_AREA_SERVED,
        servesCuisine: ["המבורגרים", "Burgers"],
        acceptsReservations: true,
        priceRange: "₪₪",
        address: ADDRESS_HE,
        maximumAttendeeCapacity: 200,
        hasOfferCatalog: groupOffers,
        keywords: "איפה לאכול בסיור בעוטף, ארוחת צהריים לקבוצות בעוטף עזה, מסעדה לקבוצות ליד נתיבות, where to eat Gaza Envelope tour, group lunch near Netivot, kosher restaurant Otef",
      },
      faqLd(GROUPS_FAQ_HE),
    ],
  },
  groupsEn: {
    path: "/en/groups",
    lang: "en",
    title: "Lunch for Groups on a Gaza Envelope Tour | HaBikta Burger, Kfar Maimon",
    description:
      "Organizing a Gaza Envelope (Otef Aza) tour? HaBikta in Kfar Maimon hosts groups and delegations - up to 200 people, kosher, 30-45 min lunch stop. WhatsApp us.",
    alternates: GROUPS_ALTERNATES,
    h1: "Where to eat on your Gaza Envelope tour",
    intro: "Lunch for groups, delegations and tours - up to 200 people, booked in advance, without breaking your schedule.",
    sections: GROUPS_SECTIONS_EN,
    faq: GROUPS_FAQ_EN,
    links: [{ href: "/groups", label: "עברית" }],
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Restaurant",
        name: "HaBikta Burger",
        description:
          "Kosher burger restaurant in Kfar Maimon, Sdot Negev, in the Gaza Envelope, hosting tour groups and delegations by advance booking.",
        url: `${SITE_URL}/en/groups`,
        "@id": `${SITE_URL}/#restaurant`,
        hasMap: "https://www.google.com/maps?q=31.4347276,34.5416983",
        telephone: "+972584633555",
        logo: `${SITE_URL}/icons/icon-512.png`,
        image: `${SITE_URL}/icons/icon-512.png`,
        geo: GEO,
        sameAs: SAME_AS,
        areaServed: GROUPS_AREA_SERVED,
        servesCuisine: ["Burgers"],
        acceptsReservations: true,
        priceRange: "₪₪",
        address: {
          "@type": "PostalAddress",
          streetAddress: "21 Derech Arvei Nahal, Tushiya",
          addressLocality: "Kfar Maimon (Tushiya)",
          addressRegion: "Sdot Negev Regional Council",
          postalCode: "8523000",
          addressCountry: "IL",
        },
        maximumAttendeeCapacity: 200,
        hasOfferCatalog: groupOffers,
        keywords: "איפה לאכול בסיור בעוטף, ארוחת צהריים לקבוצות בעוטף עזה, מסעדה לקבוצות ליד נתיבות, where to eat Gaza Envelope tour, group lunch near Netivot, kosher restaurant Otef",
      },
      faqLd(GROUPS_FAQ_EN),
    ],
  },
  otefAza: {
    path: "/otef-aza",
    lang: "he",
    title: "המבורגר בעוטף עזה - הבקתה, כפר מימון (תושיה)",
    description:
      "המבורגר בעוטף עזה - הבקתה בכפר מימון (תושיה): המבורגר, כשר, אווירה כפרית, אירוח קבוצות בסיור בעוטף ועצירה ליד יער שוקדה בדרום אדום.",
    links: [
      { href: "/groups", label: "אוכל לקבוצות בסיור בעוטף ←" },
      { href: "/", label: "להזמנה ←" },
    ],
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Restaurant",
      name: "הבקתה - המבורגר של מושבניקים",
      url: `${SITE_URL}/otef-aza`,
      telephone: "+972584633555",
        logo: `${SITE_URL}/icons/icon-512.png`,
        image: `${SITE_URL}/icons/icon-512.png`,
        geo: GEO,
        sameAs: SAME_AS,
        areaServed: AREA_SERVED,
      servesCuisine: ["המבורגרים", "Burgers"],
      acceptsReservations: true,
      address: ADDRESS_HE,
    },
  },
  otefTourLunch: {
    path: "/otef-tour-lunch",
    lang: "he",
    alternates: TOUR_LUNCH_ALTERNATES,
    title: "איפה לאכול בסיור בעוטף עזה | עצירת צהריים לקבוצות - הבקתה, כפר מימון",
    description:
      "מתכננים סיור בעוטף? הבקתה בכפר מימון - 8 דק׳ מתקומה ו-13 דק׳ מאתר הנובה. עצירת צהריים לקבוצות של 20-200 איש, כשר, 30-45 דקות, מסלולים מ-69 ₪ לאדם.",
    h1: "איפה לאכול בסיור בעוטף עזה",
    intro:
      "מארגנים סיור בעוטף ומחפשים איפה לעצור לצהריים עם הקבוצה? הבקתה בכפר מימון (תושיה) נמצאת בלב מסלול הסיור - כ-8 דקות מתקומה וכ-13 דקות מאתר הנובה - מארחת קבוצות של 20 עד 200 איש בתיאום מראש, ומאפשרת לסיים עצירת צהריים מלאה בכ-30-45 דקות.",
    sections: [
      {
        h2: "התחנות המקובלות בסיור בעוטף",
        paragraphs: [
          "רוב הסיורים בעוטף עוברים בחלק מהתחנות האלה: אתר הנובה ליד רעים, מגרש המכוניות השרופות בתקומה, הקיבוצים כפר עזה, בארי ונחל עוז, והעיר שדרות.",
          "הבקתה נמצאת בדיוק בלב מסלול הסיור: כ-8 דקות נסיעה מתקומה, כ-13 דקות מאתר הנובה וכ-15 דקות משדרות. היא בתוך מושב, כך שלא מבזבזים זמן על פקקים בעיר או על חיפוש חניה לאוטובוס - עוצרים לצהריים תוך כדי המסלול וממשיכים.",
        ],
      },
      {
        h2: "איך נראית עצירת הצהריים",
        paragraphs: [
          "1. מתאמים מראש בוואטסאפ את מספר המשתתפים, התאריך ושעת ההגעה.",
          "2. בוחרים מסלול אוכל לפי התקציב.",
          "3. ביום הסיור המדריך מעדכן כשהאוטובוס בדרך, והמטבח מתזמן את האוכל לשעת ההגעה.",
          "4. האוטובוס עוצר מול הבקתה, ושולחן השוק כבר ערוך: ההמבורגרים, המטוגנים, הירקות והרטבים, וכל אחד בונה לעצמו את המנה.",
          "5. אוכלים על הדשא, בצל העצים או בסככה המקורה, וממשיכים לתחנה הבאה.",
        ],
      },
      {
        h2: "מה מגישים וכמה זה עולה",
        paragraphs: [
          "חמישה מסלולים, מחיר לאדם כולל מע״מ: הקלאסי 69 ₪, המשודרג 82 ₪, המפנק 109 ₪, הכל כלול 139 ₪ ומסלול הבשרים 250 ₪. בכל מסלול יש המבורגר, והמסלולים המורחבים מוסיפים מטוגנים, שתייה, תוספות שולחן וקינוח. מינימום הזמנה 2,000 ₪ כולל מע״מ. הפירוט המלא בדף הקבוצות.",
        ],
      },
      {
        h2: "כשרות והתאמות",
        paragraphs: [
          "כשר בהשגחת רבנות שדות נגב. יש חלופות לצמחונים וללא גלוטן - מומלץ לעדכן מראש כמה מנות צריך.",
        ],
      },
      {
        h2: "תיאום",
        paragraphs: ["וואטסאפ 058-4633555. דרך ערבי נחל 21, תושיה (כפר מימון)."],
      },
    ],
    links: [
      { href: "/groups", label: "מסלולים ותיאום לקבוצות ←" },
      { href: "/en/groups", label: "English" },
      { href: "/otef-aza", label: "המבורגר בעוטף עזה" },
    ],
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "איפה לאכול בסיור בעוטף עזה",
      inLanguage: "he",
      url: `${SITE_URL}/otef-tour-lunch`,
      image: `${SITE_URL}/icons/icon-512.png`,
      author: { "@type": "Organization", name: "המבורגר הבקתה", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "המבורגר הבקתה", logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/icon-512.png` } },
      datePublished: "2026-10-27",
      about: {
        "@type": "Restaurant",
        name: "הבקתה - המבורגר של מושבניקים",
        url: `${SITE_URL}/groups`,
        telephone: "+972584633555",
        address: ADDRESS_HE,
        geo: GEO,
        servesCuisine: ["המבורגרים", "Burgers"],
        maximumAttendeeCapacity: 200,
        hasOfferCatalog: groupOffers,
      },
    },
  },
  otefTourLunchEn: {
    path: "/en/otef-tour-lunch",
    lang: "en",
    alternates: TOUR_LUNCH_ALTERNATES,
    title: "Where to Eat on a Gaza Envelope Tour | Group Lunch Stop - HaBikta, Kfar Maimon",
    description:
      "Planning a Gaza Envelope (Otef Aza) tour? HaBikta in Kfar Maimon is 8 min from Tkuma and 13 min from the Nova site. Kosher group lunch for 20-200 people in 30-45 minutes, from ₪69 per person.",
    h1: "Where to eat on a Gaza Envelope tour",
    intro:
      "Planning a tour of the Gaza Envelope (Otef Aza) and looking for a lunch stop for your group? HaBikta in Kfar Maimon (Tushiya) sits right on the tour route - about 8 minutes from Tkuma and 13 minutes from the Nova festival site. We host groups of 20 to 200 people by advance booking, and a full lunch stop takes about 30-45 minutes.",
    sections: [
      {
        h2: "The usual stops on a Gaza Envelope tour",
        paragraphs: [
          "Most tours of the area include some of these stops: the Nova festival site near Re'im, the burnt-cars site in Tkuma, the kibbutzim of Kfar Aza, Be'eri and Nahal Oz, and the town of Sderot.",
          "HaBikta is right in the middle of that route: about 8 minutes by bus from Tkuma, 13 minutes from the Nova site and 15 minutes from Sderot. We are inside a moshav, so there is no city traffic and no hunting for bus parking - you stop for lunch along the way and carry on.",
        ],
      },
      {
        h2: "How the lunch stop works",
        paragraphs: [
          "1. Book ahead on WhatsApp with the number of people, the date and your arrival time.",
          "2. Pick a menu that fits your budget.",
          "3. On the day, the guide lets us know when the bus is on its way, and the kitchen times the food to your arrival.",
          "4. The bus parks right outside and the market-style table is already set: burgers, fries, vegetables and sauces, and everyone builds their own plate.",
          "5. Eat on the lawn, under the trees or in the covered pergola, then move on to your next stop.",
        ],
      },
      {
        h2: "What we serve and what it costs",
        paragraphs: [
          "Five group menus, per person including VAT: Classic ₪69, Upgraded ₪82, Premium ₪109, All inclusive ₪139 and Meat feast ₪250. Every menu includes a burger, and the larger menus add fries, drinks, table extras and dessert. Minimum order ₪2,000 including VAT. Full details on the groups page.",
        ],
      },
      {
        h2: "Kosher and dietary needs",
        paragraphs: [
          "Kosher under the supervision of the Sdot Negev rabbinate. Vegetarian and gluten-free alternatives are available - please tell us in advance how many you need.",
        ],
      },
      {
        h2: "Booking",
        paragraphs: ["WhatsApp +972-58-463-3555. 21 Derech Arvei Nahal, Tushiya (Kfar Maimon), Israel."],
      },
    ],
    links: [
      { href: "/en/groups", label: "Group menus and booking →" },
    ],
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "Where to eat on a Gaza Envelope tour",
      inLanguage: "en",
      url: `${SITE_URL}/en/otef-tour-lunch`,
      image: `${SITE_URL}/icons/icon-512.png`,
      author: { "@type": "Organization", name: "HaBikta Burger", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "HaBikta Burger", logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/icon-512.png` } },
      datePublished: "2026-10-27",
      about: {
        "@type": "Restaurant",
        name: "HaBikta Burger",
        url: `${SITE_URL}/en/groups`,
        telephone: "+972584633555",
        address: {
          "@type": "PostalAddress",
          streetAddress: "21 Derech Arvei Nahal, Tushiya",
          addressLocality: "Kfar Maimon (Tushiya)",
          addressRegion: "Sdot Negev Regional Council",
          postalCode: "8523000",
          addressCountry: "IL",
        },
        geo: GEO,
        servesCuisine: ["Burgers"],
        maximumAttendeeCapacity: 200,
        hasOfferCatalog: groupOffers,
      },
    },
  },
  events: {
    path: "/events",
    lang: "he",
    title: "הזמנת אירועים ושולחן שוק | המבורגר הבקתה",
    description: "הזמנת אירוע בהבקתה: בחירת מסלול, תאריך ושעה, פרטי האירוע, חוזה וחתימה. שולחן שוק של המבורגר הבקתה.",
    h1: "🚜🍔 הזמנת אירוע - הבקתה",
    intro: "שולחן שוק • המבורגר הבקתה",
  },
  tractor: {
    path: "/tractor",
    lang: "he",
    title: "הטרקטור - המשחק של הבקתה",
    description: "קופצים מעל פרות ובורות, אוספים המבורגרים ועולים שלבים. מי שובר את השיא?",
    image: "/games-app/share-tractor.jpg",
  },
  service: {
    path: "/service",
    lang: "he",
    title: "סרוויס בבקתה - המשחק של הבקתה",
    description: "הלקוחות רעבים, הבשר על הפלטה ואבישי עצבני. כמה מנות תספיקו להוציא?",
    image: "/games-app/share-service.jpg",
  },
  about: {
    path: "/about",
    lang: "he",
    title: "אודות הבקתה - המבורגר של מושבניקים, כפר מימון (תושיה)",
    description: "הכירו את המבורגר הבקתה, עסק משפחתי במושב תושיה שבעוטף עזה: המבורגרים, אירועים וארוחות לקבוצות בתיאום מראש, ופרטי העסק.",
    h1: "אודות - המבורגר הבקתה",
    intro: '"המבורגר הבקתה" הוא עסק משפחתי במושב תושיה שבעוטף עזה, המתמחה בהמבורגרים טריים מבשר איכותי של שדות נגב, כשר בהשגחת הרבנות. כל מנה מוכנה במקום, טרייה, לפי ההזמנה.',
  },
  privacy: {
    path: "/privacy",
    lang: "he",
    title: "מדיניות פרטיות והגנה על מידע אישי | המבורגר הבקתה",
    description: "מדיניות הפרטיות של אתר המבורגר הבקתה: סוגי המידע הנאסף, מטרות השימוש, מסירת מידע, דיוור, אבטחה וזכויות המשתמש.",
  },
  terms: {
    path: "/terms",
    lang: "he",
    title: "תנאי שימוש והזמנות באתר | המבורגר הבקתה",
    description: "תנאי השימוש באתר המבורגר הבקתה: ביצוע הזמנות, תשלום ואישור עסקה, אספקה, אחריות, ביטול עסקה והחזרים.",
  },
  cookiePolicy: {
    path: "/cookie-policy",
    lang: "he",
    title: "מדיניות עוגיות והעדפות גלישה | המבורגר הבקתה",
    description: "מדיניות העוגיות של אתר המבורגר הבקתה: סוגי העוגיות, מטרות השימוש, הסכמה, ניהול והגבלת עוגיות ואבטחת מידע.",
  },
  gameRules: {
    path: "/game-rules",
    lang: "he",
    title: "תקנון התחרות במשחק הטרקטור | המבורגר הבקתה",
    description: "תקנון התחרות במשחק הטרקטור של המבורגר הבקתה: איך זוכים, הפרסים, תוספת במתנה, פרסום השם, פסילה, שינוי והפסקה.",
  },
  accessibilityStatement: {
    path: "/accessibility-statement",
    lang: "he",
    title: "הצהרת נגישות והתאמות באתר | המבורגר הבקתה",
    description: "הצהרת הנגישות של אתר המבורגר הבקתה: התאמות שבוצעו באתר, מגבלות ידועות ופרטי רכז הנגישות לפניות ובקשות התאמה.",
  },
  home: {
    path: "/",
    lang: "he",
    title: "הבקתה - המבורגר של מושבניקים | המבורגר כשר בכפר מימון ליד נתיבות",
    description: "פודטראק המבורגרים כשר בכפר מימון (תושיה), כמה דקות מנתיבות. הזמנה אונליין, ישיבה בחוץ ואירוח קבוצות בסיורים בעוטף, עד 200 איש בתיאום מראש.",
    h1: "הבקתה - המבורגר של מושבניקים",
    intro: "פודטראק המבורגרים כשר (רבנות שדות נגב) בכפר מימון (תושיה), כמה דקות מנתיבות. פתוח ראשון עד רביעי 19:00-23:00, חמישי 19:00-23:30, מוצאי שבת 19:30-00:30. דרך ערבי נחל 21, תושיה (כפר מימון).",
    links: [
      { href: "/groups", label: "אוכל לקבוצות בסיור בעוטף" },
      { href: "/faq", label: "שאלות נפוצות" },
      { href: "/our-story", label: "הסיפור של הבקתה" },
      { href: "/hamburger-kasher-netivot", label: "המבורגר כשר ליד נתיבות" },
      { href: "/eat-evening-otef", label: "איפה לאכול בערב בעוטף" },
      { href: "/otef-aza", label: "המבורגר בעוטף עזה" },
      { href: "/otef-tour-lunch", label: "איפה לאכול בסיור בעוטף" },
      { href: "/events", label: "הזמנת אירועים ושולחן שוק" },
      { href: "/en/groups", label: "Group lunch in English" },
    ],
  },
} satisfies Record<string, SeoPage>;

export const absUrl = (path: string) => `${SITE_URL}${path === "/" ? "/" : path}`;
