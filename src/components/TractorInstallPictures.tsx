// The drawings of TractorInstallSheet: what to look for on the phone, with the thing to press marked in orange.
// All of them are aria-hidden; the words of the step say the same.
import type { ReactNode } from "react";
import { ChevronRight, Copy, Ellipsis, ExternalLink, Menu, EllipsisVertical, Pointer, RotateCw, Share, SquarePlus, X } from "lucide-react";
import { useStillMotion } from "@/lib/stillMotion";

/** The download sign: the same drawing and colours as #instgo in public/games-app/index.html. */
export const DownloadBadge = ({ className = "" }: { className?: string }) => (
  <span aria-hidden className={`flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#1a0d02] ${className}`}>
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffd23c" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v11M7 9.500l5 5 5-5" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  </span>
);

/** Orange frame around the thing to press; it beats gently unless less movement was asked for. */
const Mark = ({ children, className = "" }: { children: ReactNode; className?: string }) => {
  const still = useStillMotion();
  return <span className={`relative flex items-center justify-center border-[3px] border-[#f97316] bg-[#fff1e3] text-[#1c1917] ${still ? "" : "tap-pulse"} ${className}`}>{children}</span>;
};
const Finger = () => <Pointer size={30} strokeWidth={1.6} fill="#fff" className="absolute left-1/2 top-[78%] z-10 -translate-x-[40%] text-[#1c1917] drop-shadow" />;
const Spot = ({ children }: { children: ReactNode }) => <Mark className="h-11 w-11 flex-none rounded-full">{children}<Finger /></Mark>;

const Screen = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <span aria-hidden className={`mt-2 flex w-full rounded-xl bg-[#ece8e3] px-3 ${className}`}>{children}</span>
);
const Round = ({ children }: { children: ReactNode }) => <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-white shadow-sm">{children}</span>;
const Address = () => <span className="min-w-0 flex-1 truncate text-center text-[12px] font-bold">habikta-burger.com</span>;

/** Safari on an iPhone, the bar at the bottom: tabs, the address with the three lines, forward. */
export const SafariBar = () => (
  <Screen className="h-[4.75rem] items-start pt-2 [@media(max-height:700px)]:h-[4.25rem] [@media(max-height:700px)]:pt-1">
    <span dir="ltr" className="flex w-full items-center gap-2">
      <Round><Copy size={20} className="-scale-x-100" /></Round>
      <span className="flex h-11 min-w-0 flex-1 items-center gap-1 rounded-full bg-white pl-3 shadow-sm">
        <RotateCw size={18} className="flex-none" /><Address />
        <Spot><Menu size={24} strokeWidth={2.6} /></Spot>
      </span>
      <Round><ChevronRight size={22} className="text-[#b4aea8]" /></Round>
    </span>
  </Screen>
);

/** A browser's bar at the top, the thing to press at its left end (Hebrew phones). */
export const TopBar = ({ mark }: { mark: "share" | "menu" | "app" }) => (
  <Screen className="h-[4.75rem] items-start pt-2 [@media(max-height:700px)]:h-[4.25rem] [@media(max-height:700px)]:pt-1">
    <span dir="ltr" className="flex w-full items-center gap-2">
      <Spot>{mark === "share" ? <Share size={24} strokeWidth={2.6} /> : mark === "menu" ? <EllipsisVertical size={24} strokeWidth={3} /> : <Ellipsis size={24} strokeWidth={3} />}</Spot>
      <span className="flex h-11 min-w-0 flex-1 items-center rounded-full bg-white px-3 shadow-sm"><Address /></span>
      {mark === "app" && <Round><X size={20} /></Round>}
    </span>
  </Screen>
);

const GreyRow = () => <span className="flex h-3 items-center justify-between px-3"><span className="h-1.5 w-24 rounded-full bg-[#d6d1cb]" /><span className="h-3 w-3 rounded bg-[#d6d1cb]" /></span>;
const ICONS = { share: Share, add: SquarePlus, open: ExternalLink };

/** A menu of the phone: the row to press between grey rows. */
export const MenuRow = ({ icon, label }: { icon: keyof typeof ICONS; label: string }) => {
  const Icon = ICONS[icon];
  return (
    <Screen className="flex-col gap-1 py-1">
      <GreyRow />
      <Mark className="h-9 !justify-between gap-2 rounded-lg px-3">
        <span className="text-[15px] font-bold">{label}</span><Icon size={24} strokeWidth={2.4} className="flex-none" />
      </Mark>
      <GreyRow />
    </Screen>
  );
};

/** The phone's last window: the icon, and the button that finishes (at the top, on the left). */
export const ConfirmWindow = ({ icon, label }: { icon: string; label: string }) => (
  <Screen className="py-1.5">
    <span className="flex w-full flex-col gap-2 rounded-lg bg-white p-2">
      <span className="flex items-center justify-between">
        <span className="h-1.5 w-10 rounded-full bg-[#d6d1cb]" />
        <Mark className="h-8 rounded-full px-4 text-[15px] font-bold">{label}</Mark>
      </span>
      <span className="flex items-center gap-2">
        <img src={icon} alt="" width={36} height={36} className="rounded-lg" />
        <span className="h-1.5 w-28 rounded-full bg-[#d6d1cb]" />
      </span>
    </span>
  </Screen>
);
