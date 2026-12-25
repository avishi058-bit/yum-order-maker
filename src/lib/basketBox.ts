/**
 * The basket button as a deep box: it opens, the burger lands inside, and it closes back into the button.
 * Only drawn over the button. The button itself stays where it is and takes every tap.
 */
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** The button's own color, lighter (f > 0) or darker (f < 0). */
const shades = (css: string) => {
  const [r, g, b] = (css.match(/[\d.]+/g) ?? ["224", "158", "56"]).map(Number);
  return (f: number) => `rgb(${[r, g, b].map((v) => Math.round(f > 0 ? mix(v, 255, f) : v * (1 + f))).join(",")})`;
};

export interface BasketBox {
  /** @param p how open (0 is the button, 1 is open; may pass 1 a little) @param shade how close the burger is @param hit the knock of the landing
   *  @returns the front edge of the opening on the screen: the burger is cut there. Null when the button is gone. */
  draw: (p: number, shade: number, hit: number) => { x: number; edge: number; width: number } | null;
  close: () => void;
}

const open = new WeakSet<HTMLElement>();

export function openBasketBox(holder: HTMLElement): BasketBox | null {
  const button = holder.matches("button") ? holder : holder.querySelector<HTMLElement>("button");
  if (!button || open.has(button)) return null;
  const look = getComputedStyle(button), color = shades(look.backgroundColor), edgeColor = look.borderTopColor, edgeWidth = parseFloat(look.borderTopWidth) || 0;
  const back = document.createElement("canvas"), front = document.createElement("div"), label = document.createElement("div");
  back.setAttribute("aria-hidden", "true"); front.setAttribute("aria-hidden", "true");
  back.style.cssText = "position:fixed;z-index:8999;pointer-events:none";
  front.style.cssText = "position:fixed;z-index:9001;pointer-events:none;overflow:hidden;display:flex;align-items:center;justify-content:center;box-sizing:border-box";
  label.className = button.className.replace(/\bfinish-(order|dance)\b/g, "");
  label.dir = button.dir;
  Object.assign(label.style, { background: "none", boxShadow: "none", border: "0", flex: "none", padding: "0", animation: "none" });
  front.append(label);
  const c = back.getContext("2d");
  if (!c) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let said = "";
  open.add(button);
  document.body.append(back, front);

  const draw: BasketBox["draw"] = (open01, shade, hit) => {
    if (!button.isConnected) return null;
    const at = holder.getBoundingClientRect(), p = Math.max(0, open01), q = clamp(p);
    const shown = p > 0.02;
    button.style.opacity = shown ? "0" : "";
    back.style.display = shown ? "block" : "none";
    front.style.display = shown ? "flex" : "none";
    const H = at.height, u = H / 64, W = (at.width / 2) * (1 + 0.05 * p + 0.015 * hit), x = at.left + at.width / 2, top = at.top + hit * 2.5 * u;
    const deep = 62 * u * p, ft = top + 20 * u * p, bt = ft - deep;
    if (!shown) return { x, edge: at.top + 3, width: at.width };

    // the front wall, with the button's own words on it
    if (button.innerHTML !== said) { said = button.innerHTML; label.innerHTML = said; }
    const h = top + H - ft, low = Math.min(H / 2, h * 0.95), high = Math.min(mix(H / 2, 7 * u, q), low);
    Object.assign(front.style, {
      left: `${x - W}px`, top: `${ft}px`, width: `${2 * W}px`, height: `${h}px`, borderRadius: `${high}px ${high}px ${low}px ${low}px`,
      background: `linear-gradient(${color(0.08 * q)}, ${color(-0.14 * q)})`, border: `${edgeWidth}px solid ${edgeColor}`, boxShadow: "0 10px 24px rgb(0 0 0 / 0.45)",
    });
    label.style.transform = `scale(${1 - 0.36 * q})`;

    // the inside
    const pad = 12, cw = 2 * W + pad * 2, ch = deep + pad + 14 * u;
    back.style.left = `${x - W - pad}px`; back.style.top = `${bt - pad}px`; back.style.width = `${cw}px`; back.style.height = `${ch}px`;
    back.width = Math.round(cw * dpr); back.height = Math.round(ch * dpr);
    c.setTransform(dpr, 0, 0, dpr, (W + pad) * dpr, pad * dpr); // 0,0 is the middle of the back edge
    const round = 22 * u * (1 - q) ** 1.5, xb = W - 16 * u * p - round; // nearly closed, it keeps to the button's round corners
    const mouth = (inset: number) => {
      const b = W - inset - round, t = xb - inset * 0.9, y0 = inset * 0.7, y1 = deep + (inset ? -inset * 0.1 : 12 * u), r = Math.min(14 * u, deep * 0.3);
      c.beginPath(); c.moveTo(-b, y1); c.lineTo(-t, y0 + r); c.quadraticCurveTo(-t + 2, y0, -t + 16 * u, y0); c.lineTo(t - 16 * u, y0); c.quadraticCurveTo(t - 2, y0, t, y0 + r); c.lineTo(b, y1); c.closePath();
    };
    const fade = (x0: number, y0: number, x1: number, y1: number, a: number, b: number) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, color(a)); g.addColorStop(1, color(b)); return g; };
    mouth(0); c.fillStyle = fade(0, 0, 0, deep, 0.32, 0.05); c.fill();
    c.strokeStyle = edgeColor; c.lineWidth = edgeWidth * 0.6; if (edgeWidth) c.stroke();
    c.save(); mouth(7 * u); c.clip();
    c.fillStyle = fade(0, 0, 0, deep * 0.62, -0.42, -0.74); c.fillRect(-W, 0, 2 * W, deep * 0.62);
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(s * (xb - 4 * u), 0); c.lineTo(s * (xb - 38 * u), deep * 0.62); c.lineTo(s * (xb - 30 * u), deep + 4); c.lineTo(s * (W + 6), deep + 4); c.closePath();
      c.fillStyle = fade(s * W, 0, s * (xb - 40 * u), 0, -0.26, -0.76); c.fill();
    }
    c.fillStyle = fade(0, deep * 0.6, 0, deep, -0.82, -0.66); c.fillRect(-xb + 38 * u, deep * 0.62, 2 * (xb - 38 * u), deep);
    c.fillStyle = `rgba(0,0,0,${0.5 * shade})`; c.beginPath(); c.ellipse(0, deep - 7 * u, mix(20, 66, shade) * u, 8 * u, 0, 0, 7); c.fill();
    c.restore();
    return { x, edge: ft, width: at.width };
  };
  return { draw, close: () => { open.delete(button); button.style.opacity = ""; back.remove(); front.remove(); } };
}

/** Opens fast and a little too far, stays, and closes. */
export const openness = (age: number, closing: number) => {
  const a = clamp(age / 0.22) - 1, up = 1 + 2.2 * a * a * a + 1.2 * a * a, d = clamp(closing);
  return up * (1 - d * d * (3 - 2 * d));
};
