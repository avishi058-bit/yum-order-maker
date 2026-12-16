import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { he } from "date-fns/locale";
import SignatureCanvas from "react-signature-canvas";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { CalendarSearch, ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { EVENT_ADDONS, EVENT_PACKAGES, EVENT_TYPES, EVENT_DRINK_OPTIONS, PACKAGES_WITH_DRINKS } from "@/data/eventPackages";
import { fillTemplate, generateContractPdf, applyDepositTerms, type ContractData } from "@/lib/eventContract";
import { addMinutes, splitDeposit } from "@/lib/eventDeposit";
import { endsTooLate, isClosedDay, latestEndTime } from "@/lib/jewishCalendar";
import { EventDepositPayStep, EventDepositReturn } from "@/components/events/EventDeposit";
import "@/styles/groups-theme.css";
import { cn } from "@/lib/utils";
import EventStoryGallery from "@/components/EventStoryGallery";
import Seo from "@/components/Seo";
import { SEO_PAGES } from "@/seo/pages";

const VENUE_ADDRESS = "אצלינו במקום (המבורגר הבקתה)";
const VENUE_MIN_GUESTS = 25;
// Tour groups (from the groups page) come from 20 people and always eat here.
const GROUP_MIN_GUESTS = 20;
const GROUP_STOP_MINUTES = 90;
const EVENT_MINUTES = 180;
const SEATING_OPTIONS = [
  { value: "mats", label: "🧺 ישיבה על הדשא עם מחצלות (יש צל)" },
  { value: "tables", label: "🪑 ישיבה על הדשא עם כיסאות ושולחנות" },
  { value: "any", label: "🤷 לא משנה לי" },
] as const;
const supa = supabase as any;

type Step = 1 | 2 | 3 | 4 | 5 | 6;

const STEP_LABELS: Record<Step, string> = {
  1: "מסלול",
  2: "תאריך",
  3: "פרטים",
  4: "חוזה",
  5: "חתימה",
  6: "מקדמה",
};

const EventBooking = () => {
  const [params] = useSearchParams();
  const returnBooking = params.get("booking");
  const isGroup = params.get("for") === "group";
  // One "event time"; the end is set from the usual length of the event.
  const durationMin = isGroup ? GROUP_STOP_MINUTES : EVENT_MINUTES;
  const latestStart = (d: Date) => { const end = latestEndTime(d); return end ? addMinutes(end, -durationMin) : null; };
  // Shown inside the groups page (/groups): the booking only, without the page's own header.
  const embed = params.get("embed") === "1" && typeof window !== "undefined" && window.self !== window.top;
  const minGuests = isGroup ? GROUP_MIN_GUESTS : 10;
  const [step, setStep] = useState<Step>(1);
  const [blockedDates, setBlockedDates] = useState<Date[]>([]);
  const [contractTemplate, setContractTemplate] = useState("");
  const [minimumAmount, setMinimumAmount] = useState(2000);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [availOpen, setAvailOpen] = useState(false);

  // Form state
  const [customerName, setCustomerName] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [invoiceName, setInvoiceName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [eventDate, setEventDate] = useState<Date | undefined>();
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [eventType, setEventType] = useState("");
  const [atVenue, setAtVenue] = useState(false);
  const [venuePicked, setVenuePicked] = useState(false);
  const [seatingPreference, setSeatingPreference] = useState<string>("");
  const [eventAddress, setEventAddress] = useState("");
  const [guests, setGuests] = useState<number>(50);
  const [packageId, setPackageId] = useState<string>("premium");
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>({});
  const [drinkSelections, setDrinkSelections] = useState<Record<string, number>>({});
  const [acceptTerms, setAcceptTerms] = useState(false);

  const customerSigRef = useRef<SignatureCanvas | null>(null);

  // Coming from the groups page: its form fills in what it already knows.
  useEffect(() => {
    const pkg = params.get("pkg") ?? "";
    if (EVENT_PACKAGES.some((p) => p.id === pkg)) setPackageId(pkg);
    if (!isGroup) return;
    setEventType("group-tour");
    const size = Math.round(Number(params.get("size")));
    if (size) setGuests(Math.max(GROUP_MIN_GUESTS, Math.min(300, size)));
    const name = (params.get("name") ?? "").trim().slice(0, 80);
    if (name) setCustomerName(name);
    const date = params.get("date") ?? "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const d = new Date(date + "T00:00:00");
      if (!isNaN(d.getTime()) && d >= new Date(new Date().setHours(0, 0, 0, 0)) && !isClosedDay(d)) setEventDate(d);
    }
    const time = params.get("time") ?? "";
    if (/^\d{1,2}:\d{2}$/.test(time)) {
      setStartTime(time.padStart(5, "0"));
      setEndTime(addMinutes(time, GROUP_STOP_MINUTES));
    }
    // Read once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      const [{ data: blocked }, { data: settings }] = await Promise.all([
        supa.from("event_blocked_dates").select("blocked_date"),
        supa.rpc("get_public_event_settings"),
      ]);
      if (blocked) setBlockedDates(blocked.map((r: any) => new Date(r.blocked_date + "T00:00:00")));
      if (settings) {
        const s = settings as { contract_template?: string; minimum_amount?: number };
        setContractTemplate(s.contract_template || "");
        setMinimumAmount(Number(s.minimum_amount) || 2000);
      }
    })();
  }, []);

  const selectedPackage = useMemo(
    () => EVENT_PACKAGES.find((p) => p.id === packageId) ?? EVENT_PACKAGES[0],
    [packageId]
  );
  const chosenAddons = useMemo(
    () => EVENT_ADDONS.filter((a) => selectedAddons.includes(a.id)),
    [selectedAddons]
  );
  const addonQty = (a: typeof EVENT_ADDONS[number]) =>
    a.partial ? Math.min(guests, Math.max(0, Math.floor(addonQuantities[a.id] ?? 0))) : guests;

  const venueAllowed = isGroup || guests > VENUE_MIN_GUESTS;
  useEffect(() => {
    if (!venueAllowed && atVenue) {
      setAtVenue(false);
      setSeatingPreference("");
    }
  }, [venueAllowed, atVenue]);

  const packageIncludesDrinks = PACKAGES_WITH_DRINKS.has(packageId);
  const needsDrinkSelection = packageIncludesDrinks && !atVenue;
  const drinksTotal = useMemo(
    () => Object.values(drinkSelections).reduce((s, n) => s + (Number(n) || 0), 0),
    [drinkSelections]
  );
  const setDrinkQty = (id: string, n: number) =>
    setDrinkSelections((cur) => ({ ...cur, [id]: Math.max(0, Math.floor(n || 0)) }));
  const subtotal = useMemo(() => {
    const pkg = selectedPackage.pricePerPerson * guests;
    const addonsSum = chosenAddons.reduce((s, a) => s + a.pricePerPerson * addonQty(a), 0);
    return pkg + addonsSum;
  }, [selectedPackage, chosenAddons, guests, addonQuantities]);
  const minApplied = subtotal < minimumAmount;
  const total = Math.max(subtotal, minimumAmount);
  const { deposit, balance } = splitDeposit(total);

  const filledContract = useMemo<string>(() => {
    if (!contractTemplate) return "";
    const data: ContractData = {
      customer_name: invoiceName || customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail,
      event_type: EVENT_TYPES.find((t) => t.value === eventType)?.label || eventType,
      event_date: eventDate ? format(eventDate, "dd/MM/yyyy") : "",
      start_time: startTime,
      end_time: endTime,
      event_address: atVenue ? VENUE_ADDRESS : eventAddress,
      guests_count: guests,
      package_name: selectedPackage.name,
      package_price: selectedPackage.pricePerPerson,
      addons_list: chosenAddons.map((a) => `${a.name}${a.partial ? ` (×${addonQty(a)})` : ""}`).join(", "),
      total_price: total,
    };
    return applyDepositTerms(fillTemplate(contractTemplate, data), total);
  }, [contractTemplate, customerName, invoiceName, customerPhone, customerEmail, eventType, eventDate, startTime, endTime, atVenue, eventAddress, guests, selectedPackage, chosenAddons, total]);

  const isDateBlocked = (d: Date) => {
    if (isClosedDay(d)) return true;
    const t = new Date(d).setHours(0, 0, 0, 0);
    return blockedDates.some((b) => new Date(b).setHours(0, 0, 0, 0) === t);
  };

  // Everything still missing on a step, so the customer sees the whole list at once.
  const missingOn = (s: Step): string[] => {
    const m: string[] = [];
    if (s === 1) {
      if (!guests || guests < minGuests) m.push(`מספר ${isGroup ? "משתתפים" : "אורחים"} (מינימום ${minGuests})`);
      if (!packageId) m.push("מסלול");
    }
    if (s === 2) {
      if (!eventDate) m.push("תאריך");
      if (!startTime) m.push("שעת האירוע");
      else if (eventDate && endsTooLate(eventDate, endTime)) m.push(`שעת האירוע עד ${latestStart(eventDate)} (מסיימים שעתיים לפני כניסת השבת או החג)`);
    }
    if (s === 3) {
      if (!customerName.trim()) m.push("שם מלא או שם החברה");
      if (!/^05\d{8}$/.test(customerPhone.replace(/[-\s]/g, ""))) m.push("טלפון נייד תקין (05...)");
      if (!customerEmail.includes("@")) m.push("אימייל");
      if (!eventType) m.push("סוג האירוע");
      if (venueAllowed && !venuePicked) m.push("איפה האירוע: אצלנו בבקתה או במקום אחר");
      else if (!atVenue && !eventAddress.trim()) m.push("מיקום האירוע");
      if (atVenue && !seatingPreference) m.push("סוג ישיבה");
      if (needsDrinkSelection && drinksTotal !== guests) m.push(`בחירת שתייה: נבחרו ${drinksTotal} מתוך ${guests}`);
    }
    if (s === 4 && !acceptTerms) m.push("אישור תנאי החוזה");
    return m;
  };

  const [missing, setMissing] = useState<string[]>([]);
  // Groups answer one question first (how many), then see the packages.
  const [countDone, setCountDone] = useState(!isGroup);

  const next = () => {
    if (step === 1 && !countDone) {
      if (!guests || guests < minGuests) { setMissing([`מספר משתתפים (מינימום ${minGuests})`]); return; }
      setMissing([]); setCountDone(true);
      if (embed) window.scrollTo({ top: 0 });
      return;
    }
    const m = missingOn(step);
    setMissing(m);
    if (m.length) { setTimeout(() => document.getElementById("still-missing")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50); return; }
    setStep((s) => Math.min(6, s + 1) as Step);
  };
  const prev = () => { setMissing([]); if (step === 1 && isGroup) { setCountDone(false); return; } setStep((s) => Math.max(1, s - 1) as Step); };

  // In the groups page's frame each step starts at its top.
  useEffect(() => {
    if (embed) window.scrollTo({ top: 0 });
  }, [step, embed]);

  const submitBooking = async () => {
    if (!customerSigRef.current || customerSigRef.current.isEmpty()) {
      setMissing(["חתימת לקוח"]); return;
    }
    setSubmitting(true);
    setMissing([]);
    try {
      const customerSig = customerSigRef.current.getCanvas().toDataURL("image/png");

      const payload = {
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        event_date: format(eventDate!, "yyyy-MM-dd"),
        start_time: startTime,
        end_time: endTime,
        event_type: EVENT_TYPES.find((t) => t.value === eventType)?.label || eventType,
        event_address: atVenue ? VENUE_ADDRESS : eventAddress,
        at_venue: atVenue,
        seating_preference: atVenue
          ? (SEATING_OPTIONS.find((o) => o.value === seatingPreference)?.label ?? null)
          : null,
        business_id: businessId || null,
        invoice_name: invoiceName || customerName,
        guests_count: guests,
        package_id: selectedPackage.id,
        package_name: selectedPackage.name,
        package_price_per_person: selectedPackage.pricePerPerson,
        addons: chosenAddons.map((a) => ({ ...a, quantity: addonQty(a), lineTotal: a.pricePerPerson * addonQty(a) })),
        subtotal,
        total_price: total,
        min_applied: minApplied,
        drink_selections: needsDrinkSelection
          ? EVENT_DRINK_OPTIONS
              .filter((d) => (drinkSelections[d.id] || 0) > 0)
              .reduce((acc, d) => ({ ...acc, [d.name]: drinkSelections[d.id] }), {} as Record<string, number>)
          : {},
        contract_text: filledContract,
        customer_signature: customerSig,
      };

      // Saved server-side: the business signature is attached there.
      const { data, error } = await supabase.functions.invoke("submit-event-booking", { body: payload });
      if (error || !data?.id) {
        const code = data?.error;
        throw new Error(code === "rate_limited" ? "יותר מדי ניסיונות, נסו שוב מאוחר יותר" : "שגיאה בשמירת ההזמנה");
      }
      const businessSig: string = data.businessSignature;
      const signedAt: string = data.signedAt;
      const ip: string = data.clientIp ?? "";

      const blob = await generateContractPdf({
        contractText: filledContract,
        customerSignature: customerSig,
        businessSignature: businessSig,
        signedAt: format(new Date(signedAt), "dd/MM/yyyy HH:mm"),
        clientIp: ip,
        bookingId: data.id,
      });
      setPdfBlob(blob);
      setBookingId(data.id);
      setStep(6);
    } catch (e: any) {
      setMissing([e.message || "לא הצלחנו לשמור את ההזמנה. נסו שוב, או התקשרו 058-4633555"]);
    } finally {
      setSubmitting(false);
    }
  };

  const hero = embed ? null : (
    <header className="g-hero mb-2">
      <a href={isGroup ? "/groups" : "/"} aria-label="המבורגר הבקתה">
        <img className="g-logo" src="/groups-page/img/logo.webp" width={84} height={84} alt="הבקתה - המבורגר של מושבניקים" />
      </a>
      <p className="g-eyebrow text-lg md:text-xl mb-2">
        {isGroup ? "סיורים בעוטף · כפר מימון · מ-20 עד 200 איש" : "אירועים · שולחן שוק · המבורגר הבקתה"}
      </p>
      <h1>
        {isGroup ? <>הזמנת עצירה <span className="g-red">לקבוצה.</span></> : <>הזמנת <span className="g-red">אירוע.</span></>}
      </h1>
      {step === 1 && !returnBooking && (
        <div className="g-blob">
          <img src="/groups-page/img/buffet.jpg" width={1200} height={1000} alt="שולחן שוק של הבקתה" fetchPriority="high" />
        </div>
      )}
    </header>
  );
  const marquee = embed ? null : (
    <div className="g-marquee" aria-hidden="true">
      בוחרים מסלול<i>●</i>חותמים אונליין<i>●</i>מקדמה 15% בכרטיס<i>●</i>היתרה ביום האירוע
    </div>
  );

  // Back from the payment page: show whether the deposit went through.
  if (returnBooking) {
    return (
      <div dir="rtl" className={cn("theme-groups g-page min-h-screen px-4", embed ? "py-4" : "py-6")}>
        <Seo page={SEO_PAGES.events} />
        <div className="max-w-3xl mx-auto">
          {hero}
          {marquee}
          <Card className="g-card">
            <CardContent className="p-6 md:p-8">
              <EventDepositReturn bookingId={returnBooking} cancelled={params.get("cancelled") === "1"} />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className={cn("theme-groups g-page min-h-screen px-4", embed ? "py-4" : "py-6")}>
      <Seo page={SEO_PAGES.events} />
      <div className="max-w-3xl mx-auto">
        {hero}
        {marquee}

        {/* Kosher certification banner */}
        {!embed && <div className="g-card mb-6 p-4 text-sm leading-relaxed">
          <div className="flex items-center gap-2 font-bold text-base mb-2">
            <span>✡️</span>
            <span>כשרות</span>
          </div>
          <p>
            כאשר בהשגחת <b>הרבנות המקומית שדות נגב</b>.
            ההמבורגר: <b>בשר חלק</b> ברבנות. הירק: <b>גוש קטיף</b> - תעודת כשרות רגילה.
            <span className="text-muted-foreground"> (תוספת רצועות רוסטביף - לא חלק)</span>.
          </p>
          <p className="text-xs text-muted-foreground mt-2">תעודת כשרות מעודכנת מוצגת במקום ותצורף לחוזה.</p>
        </div>}


        {step === 1 && !embed && (
          <div className="mb-6 max-w-sm mx-auto">
            <EventStoryGallery />
            <p className="text-center text-sm text-muted-foreground mt-2">רגעים מאירועים שכבר עשינו 👆</p>
          </div>
        )}

        {/* Stepper */}
        <div className="flex items-center justify-between mb-6 gap-1">
          {([1, 2, 3, 4, 5, 6] as Step[]).map((s) => (
            <div key={s} className="flex-1 flex flex-col items-center gap-1">
              <div className="flex items-center gap-1 w-full">
                <div className={cn(
                  "g-num",
                  step > s ? "bg-[var(--g-mustard)] text-[var(--g-ink)]" : step === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                )}>{s}</div>
                {s < 6 && <div className={cn("h-1.5 flex-1 rounded-full", step > s ? "bg-primary" : "bg-muted")} />}
              </div>
              <span className={cn("text-[10px] md:text-xs", step >= s ? "text-primary font-bold" : "text-muted-foreground")}>{STEP_LABELS[s]}</span>
            </div>
          ))}
        </div>

        {/* STEP 1 - Packages */}
        {step === 1 && (
          <Card className="g-card">
            <CardHeader>
              <CardTitle>🍔 בחירת מסלול ומחיר</CardTitle>
              <CardDescription>כל המחירים כוללים מע״מ • מינימום הזמנה {minimumAmount.toLocaleString()} ₪ • מקדמה 15% בכרטיס, היתרה ביום האירוע</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!countDone ? (
              <div className="g-option p-4 text-center space-y-3">
                <Label htmlFor="guests" className="g-display text-3xl block">{isGroup ? "כמה משתתפים תהיו?" : "כמה אורחים יהיו?"}</Label>
                <div className="flex items-center justify-center gap-3">
                  <Button type="button" variant="outline" className="g-pill g-line h-12 w-12 text-2xl" aria-label="פחות" onClick={() => setGuests((g) => Math.max(minGuests, Math.ceil((g || 0) / 5) * 5 - 5))}>−</Button>
                  <Input id="guests" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={guests || ""} onFocus={(e) => { const el = e.currentTarget; setTimeout(() => el.select(), 0); }} onChange={(e) => setGuests(Number(e.target.value.replace(/\D/g, "").slice(0, 3)))} className="h-14 w-28 text-center text-3xl font-bold" />
                  <Button type="button" variant="outline" className="g-pill g-line h-12 w-12 text-2xl" aria-label="יותר" onClick={() => setGuests((g) => Math.min(300, Math.floor((g || 0) / 5) * 5 + 5))}>+</Button>
                </div>
                <p className="text-sm text-muted-foreground">אפשר ללחוץ על המספר ולהקליד, או לשנות בקפיצות של 5. בשלב הבא בוחרים מסלול ורואים את המחיר לכל הקבוצה.</p>
              </div>
              ) : (
              <>
              {isGroup && (
                <div className="flex items-center justify-between g-option p-3">
                  <span><b>{guests}</b> משתתפים</span>
                  <Button type="button" variant="outline" className="g-pill g-line h-8" onClick={() => setCountDone(false)}>שינוי</Button>
                </div>
              )}

              <div className="grid gap-4">
                {EVENT_PACKAGES.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPackageId(p.id)}
                    data-on={packageId === p.id}
                    aria-pressed={packageId === p.id}
                    className="g-option text-right p-4 transition-all hover:border-primary/40"
                  >
                    <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                      <span className="g-display text-3xl">{p.emoji} {p.name}</span>
                      <span className="g-price">{p.pricePerPerson} ₪ לאדם</span>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">{p.description}</p>
                    {guests >= minGuests && (
                      <p className="font-bold mb-2">
                        סה״כ {Math.max(p.pricePerPerson * guests, minimumAmount).toLocaleString()} ₪ ל-{guests} {isGroup ? "משתתפים" : "אורחים"}
                      </p>
                    )}
                    <ul className="text-sm space-y-1">
                      {p.items.map((it, i) => <li key={i}>• {it}</li>)}
                    </ul>
                  </button>
                ))}
              </div>

              <div>
                <h3 className="mb-2 mt-4">✨ תוספות ושדרוגים</h3>
                <div className="space-y-2">
                  {EVENT_ADDONS.map((a) => {
                    const checked = selectedAddons.includes(a.id);
                    return (
                      <div key={a.id} className="g-option p-3">
                        <label className="flex items-center gap-3 cursor-pointer">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(v) => {
                              setSelectedAddons((cur) => v ? [...cur, a.id] : cur.filter((x) => x !== a.id));
                              if (v && a.partial && !addonQuantities[a.id]) {
                                setAddonQuantities((q) => ({ ...q, [a.id]: 1 }));
                              }
                            }}
                          />
                          <span className="flex-1">{a.emoji} {a.name}</span>
                          <Badge variant="outline">+{a.pricePerPerson} ₪ {a.partial ? "ליחידה" : "לאדם"}</Badge>
                        </label>
                        {checked && a.partial && (
                          <div className="mt-3 pr-8 flex items-center gap-2 flex-wrap">
                            <Label className="text-sm">כמה מנות כאלו מתוך {guests}?</Label>
                            <Input
                              type="number"
                              min={1}
                              max={guests}
                              value={addonQuantities[a.id] ?? 1}
                              onChange={(e) => setAddonQuantities((q) => ({ ...q, [a.id]: Number(e.target.value) }))}
                              className="w-24"
                            />
                            <span className="text-xs text-muted-foreground">
                              = {((addonQuantities[a.id] ?? 0) * a.pricePerPerson).toLocaleString()} ₪
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="g-sum">
                <div className="p-5 space-y-1">
                  <div className="flex justify-between text-sm"><span>מסלול × {guests} {isGroup ? "משתתפים" : "אורחים"}</span><span>{(selectedPackage.pricePerPerson * guests).toLocaleString()} ₪</span></div>
                  {chosenAddons.map((a) => {
                    const q = addonQty(a);
                    return (
                      <div key={a.id} className="flex justify-between text-sm g-muted"><span>{a.name} × {q}</span><span>+{(a.pricePerPerson * q).toLocaleString()} ₪</span></div>
                    );
                  })}
                  {minApplied && (
                    <div className="border-t border-white/20 pt-2 flex justify-between"><span>סה״כ לפי המסלול</span><span>{subtotal.toLocaleString()} ₪</span></div>
                  )}
                  {minApplied && (
                    <div className="text-xs rounded-lg p-2 mt-2 bg-[var(--g-mustard)] text-[var(--g-ink)]">
                      ⚠️ הסכום נמוך ממינימום ההזמנה. הסכום עודכן ל-{minimumAmount.toLocaleString()} ₪.
                    </div>
                  )}
                  <div className="flex justify-between items-end pt-2 border-t border-white/20">
                    <span className="font-bold">סה״כ להזמנה</span><span className="g-big">{total.toLocaleString()} ₪</span>
                  </div>
                  <div className="flex justify-between text-sm g-muted">
                    <span>מקדמה בכרטיס בהזמנה (15%)</span><span>{deposit.toLocaleString()} ₪</span>
                  </div>
                  <div className="flex justify-between text-sm g-muted">
                    <span>היתרה, ביום האירוע</span><span>{balance.toLocaleString()} ₪</span>
                  </div>
                </div>
              </div>

              <Button
                variant="outline"
                className="g-pill g-line w-full"
                onClick={() => setAvailOpen(true)}
              >
                <CalendarSearch className="ml-2 w-4 h-4" />
                בדיקת תאריכים זמינים
              </Button>
              </>
              )}
            </CardContent>
          </Card>
        )}

        {/* STEP 2 - Date & Time */}
        {step === 2 && (
          <Card className="g-card">
            <CardHeader>
              <CardTitle>📅 בחירת תאריך ושעה</CardTitle>
              <CardDescription>שבתות וחגים סגורים, ותאריכים אדומים כבר תפוסים. אפשר לבחור רק ימים פנויים.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center">
                <Calendar
                  mode="single"
                  selected={eventDate}
                  onSelect={setEventDate}
                  locale={he}
                  disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0)) || isDateBlocked(new Date(d))}
                  modifiers={{ blocked: blockedDates, closed: isClosedDay }}
                  modifiersClassNames={{ blocked: "bg-destructive/20 text-destructive line-through", closed: "opacity-40 line-through" }}
                  className="pointer-events-auto rounded-md border"
                />
              </div>
              {eventDate && (
                <p className="text-center text-sm">
                  נבחר: <b>{format(eventDate, "EEEE, d בMMMM yyyy", { locale: he })}</b>
                </p>
              )}
              {eventDate && latestEndTime(eventDate) && (
                <p className="g-option p-3 text-center text-sm">
                  🕯️ ביום הזה האירוע מתחיל עד <b>{latestStart(eventDate)}</b>, כדי לסיים שעתיים לפני כניסת השבת או החג.
                </p>
              )}
              <div>
                <Label htmlFor="event-time">שעת האירוע</Label>
                <Input id="event-time" type="time" value={startTime} onChange={(e) => { setStartTime(e.target.value); setEndTime(e.target.value ? addMinutes(e.target.value, durationMin) : ""); }} />
              </div>
              <Button variant="outline" className="g-pill g-line w-full" onClick={() => setAvailOpen(true)}>
                <CalendarSearch className="ml-2 w-4 h-4" /> תצוגת כל התאריכים הזמינים
              </Button>
            </CardContent>
          </Card>
        )}

        {/* STEP 3 - Details */}
        {step === 3 && (
          <Card className="g-card">
            <CardHeader>
              <CardTitle>📝 פרטי הלקוח</CardTitle>
              <CardDescription>פרטים אישיים לחוזה ולחשבונית</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><Label>שם מלא / שם החברה</Label><Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="שם פרטי ומשפחה או שם עסק" /></div>
                <div><Label>טלפון</Label><Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="05XXXXXXXX" /></div>
                <div className="md:col-span-2"><Label>אימייל</Label><Input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} /></div>
                <p className="md:col-span-2 text-xs text-muted-foreground">
                  הפרטים משמשים להזמנה, לחוזה ולחשבונית, לפי{" "}
                  <a href="/privacy" target="_blank" rel="noopener" className="underline">מדיניות הפרטיות</a>.
                </p>
                <div><Label>מס׳ ח.פ / עוסק <span className="text-muted-foreground text-xs">(אופציונלי)</span></Label><Input value={businessId} onChange={(e) => setBusinessId(e.target.value)} placeholder="9 ספרות" /></div>
                <div><Label>שם על החשבונית <span className="text-muted-foreground text-xs">(אופציונלי)</span></Label><Input value={invoiceName} onChange={(e) => setInvoiceName(e.target.value)} placeholder="אם ריק - יופיע השם מלמעלה" /></div>
                <div className="md:col-span-2">
                  <Label>סוג אירוע</Label>
                  <Select value={eventType} onValueChange={setEventType}>
                    <SelectTrigger><SelectValue placeholder="בחרו..." /></SelectTrigger>
                    <SelectContent className="theme-groups">
                      {EVENT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2 space-y-2">
                  {venueAllowed && (
                    <div className="space-y-2">
                      <Label>איפה האירוע?</Label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <button type="button" className="g-option p-3 text-right font-medium" data-on={venuePicked && atVenue} aria-pressed={venuePicked && atVenue} onClick={() => { setAtVenue(true); setVenuePicked(true); }}>
                          <span className="block">📍 אצלנו בבקתה</span>
                          <span className="block text-sm font-normal opacity-80">כפר מימון · יש חניה לאוטובוסים</span>
                        </button>
                        <button type="button" className="g-option p-3 text-right font-medium" data-on={venuePicked && !atVenue} aria-pressed={venuePicked && !atVenue} onClick={() => { setAtVenue(false); setVenuePicked(true); setSeatingPreference(""); }}>
                          🚚 משלוח למיקום אחר
                        </button>
                      </div>
                    </div>
                  )}
                  {atVenue && (
                    <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-3 space-y-2">
                      <Label>סוג ישיבה באירוע אצלנו</Label>
                      <Select value={seatingPreference} onValueChange={setSeatingPreference}>
                        <SelectTrigger><SelectValue placeholder="בחרו סוג ישיבה..." /></SelectTrigger>
                        <SelectContent className="theme-groups">
                          {SEATING_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {!atVenue && (venuePicked || !venueAllowed) && (
                    <div><Label>מיקום האירוע</Label><Input value={eventAddress} onChange={(e) => setEventAddress(e.target.value)} placeholder="עיר, רחוב ומספר או שם המקום" /></div>
                  )}
                </div>
              </div>

              {/* Drinks - outside-venue events only. אצלנו במקום השתייה מסופקת ישירות ואין צורך שהלקוח יבחר. */}
              {needsDrinkSelection && (
                <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-4 space-y-3">
                  <div>
                    <h3 className="font-bold text-base">🥤 בחירת שתייה לאירוע</h3>
                    <p className="text-xs text-muted-foreground">
                      חלקו את השתייה בין הסוגים לפי טעמכם.
                      סה״כ יחידות צריכות להיות זהות למספר האורחים ({guests}).
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EVENT_DRINK_OPTIONS.map((d) => (
                      <div key={d.id} className="flex items-center gap-2 p-2 rounded-md border bg-background">
                        <span className="flex-1 text-sm">{d.emoji} {d.name}</span>
                        <div className="flex items-center gap-1" dir="ltr">
                          <button
                            type="button"
                            aria-label={`פחות ${d.name}`}
                            className="g-pill g-line h-9 w-9 rounded-full border text-lg font-bold leading-none disabled:opacity-40"
                            disabled={!(drinkSelections[d.id] > 0)}
                            onClick={() => setDrinkQty(d.id, (drinkSelections[d.id] || 0) - 1)}
                          >−</button>
                          <Input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            aria-label={`כמה ${d.name}`}
                            value={drinkSelections[d.id] ? String(drinkSelections[d.id]) : ""}
                            onChange={(e) => setDrinkQty(d.id, Number(e.target.value.replace(/\D/g, "")))}
                            onFocus={(e) => e.target.select()}
                            className="w-14 text-center px-1"
                            placeholder="0"
                          />
                          <button
                            type="button"
                            aria-label={`עוד ${d.name}`}
                            className="g-pill g-line h-9 w-9 rounded-full border text-lg font-bold leading-none"
                            onClick={() => setDrinkQty(d.id, (drinkSelections[d.id] || 0) + 1)}
                          >+</button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={cn(
                    "flex justify-between items-center px-3 py-2 rounded-md text-sm font-bold",
                    drinksTotal === guests ? "bg-green-500/15 text-green-700 dark:text-green-400" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  )}>
                    <span>סה״כ יחידות שנבחרו</span>
                    <span>{drinksTotal} / {guests}</span>
                  </div>
                </div>
              )}
              {packageIncludesDrinks && atVenue && (
                <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                  🏠 האירוע מתקיים אצלנו במקום - השתייה תסופק ישירות ואין צורך לבחור מראש.
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* STEP 4 - Contract */}
        {step === 4 && (
          <Card className="g-card">
            <CardHeader>
              <CardTitle>📃 חוזה האירוע</CardTitle>
              <CardDescription>קראו בעיון לפני החתימה</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-white rounded-2xl p-4 max-h-96 overflow-y-auto whitespace-pre-wrap text-sm leading-7">
                {filledContract}
              </div>
              <div className="g-option p-3 text-sm">
                💳 אחרי החתימה משלמים מקדמה של 15% בכרטיס אשראי: <b>{deposit.toLocaleString()} ₪</b>. היתרה, <b>{balance.toLocaleString()} ₪</b>, משולמת ביום האירוע.
              </div>
              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox checked={acceptTerms} onCheckedChange={(v) => setAcceptTerms(!!v)} />
                <span className="text-sm">קראתי את החוזה, הבנתי את תנאיו ואני מאשר/ת אותם</span>
              </label>
            </CardContent>
          </Card>
        )}

        {/* STEP 5 - Signatures */}
        {step === 5 && (
          <Card className="g-card">
            <CardHeader>
              <CardTitle>✍️ חתימות דיגיטליות</CardTitle>
              <CardDescription>שני הצדדים חותמים כדי להשלים את החוזה</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="mb-2 block">חתימת לקוח ({customerName})</Label>
                <div className="border-2 border-dashed rounded-lg bg-white">
                  <SignatureCanvas ref={customerSigRef} canvasProps={{ className: "w-full h-40" }} penColor="black" />
                </div>
                <Button variant="ghost" size="sm" onClick={() => customerSigRef.current?.clear()} className="mt-1">נקה</Button>
              </div>
              <div>
                <Label className="mb-2 block">חתימת בעל העסק (חתומה מראש)</Label>
                <div className="border rounded-lg bg-white flex items-center justify-center h-20 text-sm text-muted-foreground">
                  החתימה תצורף אוטומטית לחוזה לאחר החתימה שלך
                </div>
              </div>
              <Button onClick={submitBooking} disabled={submitting} className="g-pill w-full" size="lg">
                {submitting ? "שומר..." : "חתימה ומעבר לתשלום מקדמה"}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* STEP 6 - Deposit */}
        {step === 6 && bookingId && (
          <Card className="g-card">
            <CardContent className="p-6 md:p-8">
              <EventDepositPayStep bookingId={bookingId} phone={customerPhone} email={customerEmail} total={total} pdfBlob={pdfBlob} />
            </CardContent>
          </Card>
        )}

        {/* What is still missing on this step */}
        {step < 6 && missing.length > 0 && (
          <div id="still-missing" role="alert" className="g-option mt-6 p-4 border-2 border-[var(--g-flame)]">
            <p className="font-bold mb-1">עוד לא מילאתם:</p>
            <ul className="text-sm space-y-1">{missing.map((x) => <li key={x}>• {x}</li>)}</ul>
          </div>
        )}

        {/* Navigation */}
        {step < 6 && (
          <div className="flex justify-between mt-6">
            <Button variant="outline" className="g-pill g-line" onClick={prev} disabled={step === 1 && !(isGroup && countDone)}>
              <ChevronRight className="ml-1 w-4 h-4" /> חזרה
            </Button>
            {step < 5 && (
              <Button className="g-pill" onClick={next}>
                המשך <ChevronLeft className="mr-1 w-4 h-4" />
              </Button>
            )}
          </div>
        )}

        {/* Available dates dialog */}
        <Dialog open={availOpen} onOpenChange={setAvailOpen}>
          <DialogContent dir="rtl" className="theme-groups max-w-md">
            <DialogHeader>
              <DialogTitle>🗓️ תאריכים זמינים</DialogTitle>
              <DialogDescription>
                תאריכים <span className="text-destructive font-bold">אדומים</span> תפוסים.
                שאר התאריכים זמינים להזמנה.
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-center">
              <Calendar
                mode="single"
                selected={eventDate}
                onSelect={(d) => { if (d && !isDateBlocked(d) && d >= new Date(new Date().setHours(0,0,0,0))) { setEventDate(d); setAvailOpen(false); } }}
                locale={he}
                disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0)) || isDateBlocked(new Date(d))}
                modifiers={{ blocked: blockedDates }}
                modifiersClassNames={{ blocked: "bg-destructive/20 text-destructive line-through" }}
                className="pointer-events-auto rounded-md border"
              />
            </div>
            <p className="text-xs text-muted-foreground text-center">לחיצה על תאריך זמין תבחר אותו לאירוע שלך</p>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default EventBooking;
