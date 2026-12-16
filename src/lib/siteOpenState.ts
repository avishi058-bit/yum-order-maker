import { israelBusinessDate, israelOpeningTime } from "@/lib/businessDate";

export type SiteOpenState = "open" | "closedTonight" | "busy" | "doneToday" | "opening" | "outsideHours";

export const siteOpenState = (
  restaurant: {
    website_open: boolean;
    website_opened_at: string | null;
    closed_tonight_date: string | null;
    /** Kiosk screen open. Missing = treat as open (never claim "done for today" without knowing). */
    station_open?: boolean;
    /** Kitchen still has new/preparing orders. Missing = treat as yes. */
    has_open_orders?: boolean;
  },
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
  const openedToday = opened >= earliest && opened <= now.getTime() &&
    israelBusinessDate(new Date(opened)) === businessDate;
  if (!openedToday) return "opening";
  // Website and kiosk both closed and the kitchen has nothing left: the shift is over.
  if (restaurant.station_open === false && restaurant.has_open_orders === false) return "doneToday";
  return "busy";
};