// The Google Ads choice. public/ads-consent.js holds the logic, shared with the plain groups pages.
type Ads = { choice: () => string | null; set: (ok: boolean) => void };
const ads = () => (window as unknown as { hbAds?: Ads }).hbAds;
export const adsChoice = () => ads()?.choice() ?? null;
export const setAdsChoice = (ok: boolean) => ads()?.set(ok);
