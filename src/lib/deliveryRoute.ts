/* eslint-disable @typescript-eslint/no-explicit-any -- Google Maps JS is loaded at runtime, untyped */
// Delivery price without Lovable (16.12). The browser asks Google for the
// driving route from the restaurant with the site's own Maps key; the database
// function delivery_request_create checks the route and sets the price itself.
import { loadMaps, DEFAULT_CENTER } from "@/components/LocationPickerModal";

export const DELIVERY_MAX_MINUTES = 25;
const MULTIPLIER = 1.7;

/** (minutes + km) * 1.7, with .5 rounding DOWN (12.5 -> 12, 12.51 -> 13). Same as the database. */
export const deliveryPrice = (km: number, minutes: number): number => {
  const raw = (minutes + km) * MULTIPLIER;
  const floor = Math.floor(raw);
  return raw - floor > 0.5 ? floor + 1 : floor;
};

export type RouteResult =
  | { ok: true; km: number; minutes: number; price: number; address: string | null }
  | { ok: false; reason: "out_of_range"; minutes: number }
  | { ok: false; reason: "failed"; detail: string };

/** Best-effort street address for a point (null if Google can't tell). */
const reverseGeocode = async (lat: number, lng: number): Promise<string | null> => {
  try {
    const g = (window as any).google;
    const { Geocoder } = await g.maps.importLibrary("geocoding");
    const { results } = await new Geocoder().geocode({ location: { lat, lng }, language: "he", region: "IL" });
    return results?.[0]?.formatted_address ?? null;
  } catch {
    return null;
  }
};

export async function computeDeliveryRoute(lat: number, lng: number): Promise<RouteResult> {
  try {
    await loadMaps();
    const g = (window as any).google;
    const { Route } = await g.maps.importLibrary("routes");
    const { routes } = await Route.computeRoutes({
      origin: DEFAULT_CENTER,
      destination: { lat, lng },
      travelMode: "DRIVING",
      routingPreference: "TRAFFIC_AWARE",
      fields: ["distanceMeters", "durationMillis"],
    });
    const r = routes?.[0];
    if (!r?.distanceMeters || !r?.durationMillis) return { ok: false, reason: "failed", detail: "no_route" };
    const km = r.distanceMeters / 1000;
    const minutes = r.durationMillis / 60000;
    if (minutes > DELIVERY_MAX_MINUTES) return { ok: false, reason: "out_of_range", minutes };
    const address = await reverseGeocode(lat, lng);
    return { ok: true, km, minutes, price: deliveryPrice(km, minutes), address };
  } catch (e) {
    return { ok: false, reason: "failed", detail: String((e as Error)?.message ?? e) };
  }
}
