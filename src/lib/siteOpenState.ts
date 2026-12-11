import { israelBusinessDate, israelOpeningTime } from "@/lib/businessDate";

export type SiteOpenState = "open" | "closedTonight" | "busy" | "opening" | "outsideHours";

export const siteOpenState = (
  restaurant: { website_open: boolean; website_opened_at: string | null; closed_tonight_date: string | null },
  hours: { isOpen: boolean; openingDate: string; todayHours: { from: string } },
  now: Date,
): SiteOpenState => {
  if (restaurant.website_open) return "open";
  const businessDate = israelBusinessDate(now);
  if (restaurant.closed_tonight_date === businessDate) return "closedTonight";
  if (!hours.isOpen) return "outsideHours";
  const opened = restaurant.website_opened_at ? Date.parse(restaurant.website_opened_at) : NaN;
  const earliest = Math.max(
    israelOpeningTime(businessDate, "06:00"),
    israelOpeningTime(hours.openingDate, hours.todayHours.from) - 3 * 60 * 60 * 1000,
  );
  return opened >= earliest && opened <= now.getTime() &&
    israelBusinessDate(new Date(opened)) === businessDate ? "busy" : "opening";
};