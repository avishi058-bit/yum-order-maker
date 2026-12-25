import tractorSvg from "@/assets/tow-tractor.svg?raw";
import wheelSvg from "@/assets/tow-wheel.svg?raw";
import burger from "@/assets/tow-burger.webp";

const ROLL = 1.85, SETTLE = 0.9, DROP = 0.26; // seconds
const TW = 240, K = TW / 330; // the tractor's width on the screen, and its scale
const out = (u: number) => 1 - (1 - u) ** 3, inn = (u: number) => u ** 3;

/**
 * The tractor of הבקתה tows a card in from the left, lets go of it and drives on.
 * Only moves the card that is already on the page: whatever happens, it ends in its place.
 * Returns a function that ends it at once.
 */
export function towIn(card: HTMLElement) {
  const W = window.innerWidth, H = window.innerHeight, r = card.getBoundingClientRect();
  const cx = r.left + r.width / 2, half = r.width / 2;
  const ground = Math.min(r.bottom + 32, H - 8);
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.dir = "ltr";
  layer.style.cssText = "position:fixed;inset:0;overflow:hidden;z-index:10050;pointer-events:none";
  const piece = (html: string, css: string) => {
    const e = document.createElement("div");
    e.innerHTML = html;
    e.style.cssText = `position:absolute;left:0;top:0;will-change:transform;${css}`;
    (e.firstElementChild as SVGElement | null)?.setAttribute("style", "display:block;width:100%;overflow:visible");
    layer.append(e);
    return e;
  };
  const rope = piece(`<svg width="${W}" height="${H}"><path fill="none" stroke="#3a2110" stroke-width="7" stroke-linecap="round"/><path fill="none" stroke="#d9b98a" stroke-width="4" stroke-linecap="round" stroke-dasharray="5 3"/></svg>`, `width:${W}px`);
  // a card taller than the screen has no room for wheels: they would sit on its buttons
  const wheels = (r.bottom + 20 > H ? [] : [-1, 1]).map((side) => ({ side, el: piece(wheelSvg, "width:52px") }));
  const tractor = piece(tractorSvg, `width:${TW}px`);
  const part = (id: string) => tractor.querySelector<SVGElement>(`#tow-${id}`);
  const [w1, w2, body, lamp] = ["w1", "w2", "body", "lamp"].map(part);
  const rolls = wheels.map((w) => w.el.querySelector<SVGElement>("[data-roll]"));
  // the burger rides on top of the card, and stays there; no room above the card, no burger
  let rider: HTMLImageElement | null = null;
  if (r.top > 50) {
    rider = document.createElement("img");
    rider.alt = ""; rider.src = burger; rider.setAttribute("aria-hidden", "true");
    rider.style.cssText = "position:absolute;left:72%;top:-41px;width:58px;pointer-events:none";
    card.append(rider);
  }

  const turn = (el: SVGElement | null, px: number, radius: number) => el?.setAttribute("transform", `rotate(${((px / radius) * 57.296) % 360})`);
  const drive = (x: number, t: number, push: number) => {
    // the wheels touch the ground at y=194 of the drawing
    tractor.style.transform = `translate3d(${x - TW / 2}px,${ground - 194 * K}px,0)`;
    turn(w1, x, 62 * K); turn(w2, x, 40 * K);
    body?.setAttribute("transform", `translate(0 ${Math.sin(t * 31) * 1.3 + Math.sin(t * 19) * 0.9}) rotate(${Math.sin(t * 13) * 0.6 - push} 84 132)`);
    lamp?.setAttribute("fill", Math.floor(t * 5) % 2 ? "#ffcf4a" : "#a8660a");
  };
  const place = (x: number, tilt = 0, hop = 0, dy = 0) => {
    card.style.transform = `translate3d(${x - cx}px,${dy}px,0) rotate(${tilt}deg)`;
    if (rider) rider.style.transform = `translate(${hop * 0.2}px,${-Math.abs(hop)}px) rotate(${hop * 1.5}deg)`;
  };
  const roll = (x: number, size = 1) => wheels.forEach((w, i) => {
    w.el.style.transform = `translate3d(${x + w.side * (half - 56) - 26}px,${ground - 52}px,0) scale(${size})`;
    turn(rolls[i], x, 26);
  });
  const line = (d: string) => rope.querySelectorAll("path").forEach((p) => p.setAttribute("d", d));
  const puff = (x: number, y: number, color: string, size: number, strength: number, up: number) => {
    const e = document.createElement("i");
    e.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:${color};filter:blur(3px);opacity:0`;
    layer.append(e);
    e.animate([{ transform: "scale(.45)", opacity: strength }, { transform: `translate(${-26 - Math.random() * 16}px,${-up}px) scale(2.1)`, opacity: 0 }], 760).onfinish = () => e.remove();
  };

  const gap = half + 40 + TW / 2, from = -(gap + TW / 2 + 10), way = cx - from;
  const at = (t: number) => from + way * (t / ROLL) ** 1.15, speed = (way * 1.15) / ROLL;
  let begin = 0, lastPuff = 0, raf = 0, letGo = false;
  const end = () => {
    cancelAnimationFrame(raf);
    clearTimeout(guard);
    layer.remove();
    card.style.transform = "";
    if (rider) rider.style.transform = "";
  };
  // a slow or sleeping phone never leaves the card outside
  const guard = window.setTimeout(end, 9000);

  const frame = (now: number) => {
    begin ||= now;
    const t = (now - begin) / 1000;
    const rolling = Math.min(1, t / ROLL), after = t - ROLL;
    if (after < 0) {
      const x = at(t), a = x + half - 4, b = x + gap - TW / 2 + 6;
      place(x, -1 + Math.sin(t * 15) * 0.6, Math.sin(t * 15) * 3);
      roll(x);
      drive(x + gap, t, 1.2 * (1 - rolling));
      line(`M${a} ${ground - 34} Q${(a + b) / 2} ${ground - 29 + Math.sin(t * 23) * 3} ${b} ${ground - 47 * K}`);
      if (t - lastPuff > 0.08) {
        lastPuff = t;
        puff(x + gap + 43 * K, ground - 178 * K, "#b9b2ac", 15, 0.5, 54);
        if (Math.random() < 0.6) puff(x + gap - 90 * K, ground - 3, "#a98f78", 14, 0.35, 18);
      }
    } else {
      if (!letGo) { letGo = true; for (const q of [-1, -0.7, 0.7, 1]) puff(cx + q * half * 0.72, ground - 2, "#a98f78", 22, 0.45, 22); }
      drive(cx + speed * after + gap + 260 * after * after, t, 1.5);
      const u = Math.min(1, after / 0.26), a = cx + half - 4;
      line(`M${a} ${ground - 34} q${30 * (1 - u)} ${8 + 20 * u} ${44 * (1 - u)} ${30 * u}`);
      rope.style.opacity = String(1 - u);
      const sway = Math.exp(-5.5 * after) * Math.sin(after * 12), x = cx + (speed / 12) * sway * 0.6;
      const fall = Math.min(1, Math.max(0, (after - SETTLE) / DROP));
      place(x, sway * 5, after < 0.45 ? Math.sin(Math.min(1, after * 2.4) * Math.PI) * 30 : 0, Math.sin(Math.PI * fall) * 5.6);
      roll(x, 1 - inn(fall));
      if (fall >= 1 && out(u) >= 1) { end(); return; }
    }
    raf = requestAnimationFrame(frame);
  };
  document.body.append(layer);
  place(from); roll(from); drive(from + gap, 0, 1);
  raf = requestAnimationFrame(frame);
  return end;
}
