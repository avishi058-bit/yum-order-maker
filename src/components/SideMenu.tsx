import { useState } from "react";
import { scrollKind } from "@/lib/stillMotion";
import { useNavigate } from "react-router-dom";
import {
  Menu,
  LogIn,
  LogOut,
  Clock,
  MapPin,
  UtensilsCrossed, Bus, Smartphone,
  Wheat,
  AlertTriangle,
  ChevronLeft,
  Heart,
  Gamepad2,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";
import { look } from "@/lib/look";
import { useBusinessHours, DAY_NAMES_HE } from "@/hooks/useBusinessHours";
import WazeIcon from "@/components/icons/WazeIcon";

interface SideMenuProps {
  onLoginClick: () => void;
  onUpdateFavorite?: () => void;
  /** Set when installing on the home screen is offered from this menu. */
  onInstall?: () => void;
}

type ModalKey = null | "hours" | "address" | "menu" | "gluten" | "allergens";

const SideMenu = ({ onLoginClick, onUpdateFavorite, onInstall }: SideMenuProps) => {
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState<ModalKey>(null);
  const navigate = useNavigate();
  const { isLoggedIn, customer, logout } = useCustomerAuth();
  const { comingDays } = useBusinessHours();

  const closeAll = () => {
    setOpen(false);
    setModal(null);
  };

  const handleAuthClick = () => {
    setOpen(false);
    if (isLoggedIn) {
      logout();
    } else {
      onLoginClick();
    }
  };

  const openModal = (key: Exclude<ModalKey, null>) => {
    setOpen(false);
    // small delay so the sheet finishes its exit before the dialog opens
    setTimeout(() => setModal(key), 150);
  };

  const scrollToMenu = () => {
    setOpen(false);
    setTimeout(() => {
      document.getElementById("menu")?.scrollIntoView({ behavior: scrollKind() });
    }, 200);
  };

  const items: { label: string; icon: React.ElementType; onClick: () => void; highlight?: boolean }[] = [
    {
      label: isLoggedIn ? `התנתק${customer?.name ? ` (${customer.name})` : ""}` : "התחבר לאתר",
      icon: isLoggedIn ? LogOut : LogIn,
      onClick: handleAuthClick,
    },
    ...(isLoggedIn && onUpdateFavorite
      ? [{
          label: "עדכן את הקבוע שלי",
          icon: Heart,
          onClick: () => { setOpen(false); onUpdateFavorite(); },
          highlight: true,
        }]
      : []),
    { label: "שעות פעילות", icon: Clock, onClick: () => openModal("hours") },
    { label: "כתובת", icon: MapPin, onClick: () => openModal("address") },
    { label: "תפריט", icon: UtensilsCrossed, onClick: scrollToMenu },
    { label: "המשחקים שלנו", icon: Gamepad2, onClick: () => { setOpen(false); navigate("/games"); } },
    ...(look ? [{ label: "קבוצות וסיורים", icon: Bus, onClick: () => { setOpen(false); window.location.href = "/groups"; } }] : []),
    ...(onInstall ? [{ label: "הוסף למסך הבית", icon: Smartphone, onClick: () => { setOpen(false); onInstall(); } }] : []),
    { label: "ללא גלוטן", icon: Wheat, onClick: () => openModal("gluten") },
    { label: "מידע אלרגנים", icon: AlertTriangle, onClick: () => openModal("allergens") },
  ];

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            aria-label="פתח תפריט"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent"
          >
            <Menu size={22} />
          </button>
        </SheetTrigger>

        <SheetContent side="right" className="w-[280px] sm:w-[320px] p-0 pwa-safe-screen" dir="rtl">
          <SheetHeader className="border-b border-border px-5 py-4 text-right">
            <SheetTitle className="text-lg font-black text-primary">הבקתה 🐄</SheetTitle>
            {isLoggedIn && customer?.name && (
              <p className="text-xs text-muted-foreground">שלום, {customer.name}</p>
            )}
          </SheetHeader>

          <nav className="flex flex-col py-2">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <SheetClose asChild key={item.label}>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className={`flex items-center justify-between gap-3 px-5 py-3.5 text-right transition-colors ${
                      item.highlight
                        ? "bg-green-500/10 hover:bg-green-500/20 active:bg-green-500/30"
                        : "hover:bg-accent/60 active:bg-accent"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon size={18} className={item.highlight ? "text-green-600 fill-green-600" : "text-primary"} />
                      <span className={`text-sm font-semibold ${item.highlight ? "text-green-700 dark:text-green-400" : "text-foreground"}`}>
                        {item.label}
                      </span>
                    </div>
                    <ChevronLeft size={16} className="text-muted-foreground" />
                  </button>
                </SheetClose>
              );
            })}
          </nav>

          <div className="absolute bottom-4 left-0 right-0 px-5 text-center text-xs text-muted-foreground pwa-safe-absolute-bottom">
            <p>058-4633-555</p>
          </div>
        </SheetContent>
      </Sheet>

      {/* Info modals */}
      <Dialog open={modal !== null} onOpenChange={(o) => !o && setModal(null)}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          {modal === "hours" && (
            <>
              <DialogHeader>
                <DialogTitle>שעות פעילות</DialogTitle>
              </DialogHeader>
              <ul className="divide-y divide-border">
                {comingDays.map(({ date, dayIndex, hours: day, isToday }) => {
                  const name = DAY_NAMES_HE[dayIndex];
                  return (
                    <li
                      key={date}
                      className={`flex items-center justify-between py-2.5 text-sm ${
                        isToday ? "font-bold text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      <span>
                        {name}
                        {isToday && <span className="mr-2 text-xs text-primary">(היום)</span>}
                      </span>
                      <span>{day.open ? `${day.from} - ${day.to}` : "סגור"}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {modal === "address" && (
            <>
              <DialogHeader>
                <DialogTitle>כתובת</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="space-y-1">
                  <p className="font-bold text-foreground">📍 דרך ערבי נחל 21, תושיה (כפר מימון)</p>
                  <p className="text-muted-foreground">בואו לטעום את הסמאש של מושבניקים, ישר מהבקתה.</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <a
                    href="https://waze.com/ul?q=דרך%20ערבי%20נחל%2021%20תושיה"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    <WazeIcon size={16} className="text-white" />
                    נווט עם Waze
                  </a>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=דרך+ערבי+נחל+21+תושיה"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-border bg-background px-4 py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
                  >
                    <MapPin size={14} />
                    Google Maps
                  </a>
                </div>
              </div>
            </>
          )}

          {modal === "gluten" && (
            <>
              <DialogHeader>
                <DialogTitle>ללא גלוטן</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>
                  המטבח שלנו אינו ייעודי לנטולי גלוטן, ולכן ייתכן זיהום צולב. אנא יידעו את הצוות
                  לפני ההזמנה אם יש רגישות חמורה.
                </p>
                <p className="font-bold text-foreground">איך מזמינים המבורגר בלחמנייה ללא גלוטן</p>
                <p>
                  יש להיכנס לכל אחת מהמנות, והלחמנייה ללא גלוטן נמצאת תחת חלונית התוספות.
                  בספיישל הדגל ובקריספי צ׳יקן אין אפשרות ללחמנייה ללא גלוטן.
                </p>
              </div>
            </>
          )}

          {modal === "allergens" && (
            <>
              <DialogHeader>
                <DialogTitle>מידע על אלרגנים</DialogTitle>
              </DialogHeader>
              <div className="max-h-[70vh] overflow-y-auto space-y-3 text-sm text-muted-foreground leading-relaxed pr-1">
                <p>
                  המזון המוגש אצלנו מוכן במטבח פעיל שבו נעשה שימוש במגוון רחב של חומרי גלם, לרבות אלרגנים שונים.
                </p>
                <p>
                  למרות שאנו עושים מאמצים להפחית חשיפה לאלרגנים, אין באפשרותנו להבטיח סביבת הכנה סטרילית לחלוטין או היעדר מוחלט של אלרגנים מכל סוג שהוא.
                </p>
                <p>
                  ייתכן כי כל מוצר המוגש בעסק עלול להכיל, או לבוא במגע (זיהום משני), עם אחד או יותר מהאלרגנים הבאים:
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-foreground list-disc pr-5">
                  <li>גלוטן (חיטה, שעורה, שיפון, כוסמין)</li>
                  <li>ביצים</li>
                  <li>שומשום</li>
                  <li>סויה</li>
                  <li>חרדל</li>
                  <li>דגים</li>
                  <li>בוטנים</li>
                  <li>אגוזים מכל הסוגים (שקדים, מלך, פקאן, קשיו, פיסטוק, לוז וכו׳)</li>
                  <li>סלרי</li>
                  <li>שום</li>
                  <li>בצל</li>
                  <li>תבלינים ותערובות תיבול</li>
                  <li>שמנים (כולל שמן טיגון משותף)</li>
                  <li>חומרי טעם וריח</li>
                  <li>חומרים משמרים</li>
                  <li>צבעי מאכל</li>
                </ul>
                <p>
                  בנוסף, קיימת אפשרות לזיהום משני עקב שימוש בציוד משותף, משטחי עבודה, שמנים לטיגון, כלי בישול ואחסון משותף של חומרי גלם.
                </p>
                <p>
                  מובהר בזאת כי כל המידע הנמסר ללקוח, בין אם בעל פה ובין אם בכתב, הינו מידע כללי בלבד ואינו מהווה התחייבות להיעדר אלרגנים במוצרים.
                </p>
                <p className="text-foreground font-semibold">לקוחות הסובלים מאלרגיות או רגישויות למזון מתבקשים:</p>
                <ul className="list-disc pr-5 space-y-1">
                  <li>ליידע את צוות המקום מראש</li>
                  <li>לבדוק את רכיבי המנה לפני ההזמנה</li>
                  <li>לשקול היטב את התאמת המוצר לצרכיהם האישיים</li>
                </ul>
                <p>
                  האחריות הבלעדית לבחירת המוצרים והתאמתם לצרכים התזונתיים והבריאותיים של הלקוח חלה על הלקוח בלבד.
                </p>
                <p>
                  הלקוח מצהיר כי ידוע לו שהמזון מוכן בסביבה שאינה סטרילית לאלרגנים, וכי הוא נוטל על עצמו את מלוא הסיכון הכרוך בצריכת המוצרים.
                </p>
                <p>
                  העסק לא יישא באחריות לכל נזק, תגובה אלרגית או פגיעה מכל סוג, ישירה או עקיפה, לרבות נזקי גוף, הנובעת מצריכת מזון שהוכן או הוגש במקום, למעט במקרים בהם נקבע אחרת על פי דין שאינו ניתן להתניה.
                </p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SideMenu;
