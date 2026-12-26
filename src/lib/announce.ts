let region: HTMLElement | null = null;

/** Says a short sentence to screen readers. Nothing is seen on the screen. */
export const announce = (text: string) => {
  if (!region) {
    region = document.createElement("div");
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.className = "sr-only";
    region.dir = "rtl";
    document.body.append(region);
  }
  const box = region;
  box.textContent = "";
  // the same sentence twice in a row is said twice
  setTimeout(() => { box.textContent = text; }, 60);
};
