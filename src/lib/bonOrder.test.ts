import { describe, expect, it } from "vitest";
import source from "../../public/games-app/bon.js?raw";
import { burgerLayers } from "./burgerStack";

// the soldiers' order of the kitchen game: one guest with many dishes, and who waits meanwhile
const win: Record<string, any> = {};
new Function("window", source)(win);
const { BonData: D, BonRules } = win;
const hard = D.SHIFTS.filter((c: any) => c.order);
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const cook = (game: any, s: any) => {
  const next = game.step(s.active);
  if (next) next.tap != null ? game.tap(next.tap) : game.press(next.press);
};
/** plays with no mistakes until the soldiers are at the window and have said what they want */
const land = (shift: string, seed = 1, lastOrder = "") => {
  const game = BonRules(random(seed));
  const s = game.start({ shift, lastOrder });
  for (let i = 0; i < 9000 && !(s.big && !(s.big.talk > 0)); i++) { game.tick(0.05); if (!s.big) cook(game, s); }
  expect(s.big, shift).toBeTruthy();
  s.events.length = 0;
  return { game, s };
};
/** nobody cooks until somebody waits */
const waiting = (seed = 1) => {
  const { game, s } = land("sat", seed);
  let guest: any;
  for (let i = 0; i < 600 && !guest; i++) { game.tick(0.05); guest = s.bons.find((b: any) => b !== s.big && !(b.talk > 0)); }
  expect(guest.ask).toBeGreaterThan(0);
  return { game, s, guest };
};

describe("the list of orders", () => {
  it("is only in the three hardest shifts, never in the endless one", () => {
    expect(hard.map((c: any) => c.id)).toEqual(["sat", "fast", "pesach"]);
    for (const c of hard) expect(c.order.from.length).toBeGreaterThan(1);
    const sizes = Object.fromEntries(hard.map((c: any) => [c.id, c.order.from.map((k: string) => D.ORDERS[k].length)]));
    expect(sizes).toEqual({ sat: [7, 7, 7], fast: [7, 8], pesach: [10, 10] });
  });
  it("has real dishes, every one different, only from the trays of the shift, in the order they lie on the burger", () => {
    const topping: Record<string, string> = { ched: "vegan-cheddar", jam: "onion-jam", pepper: "hot-pepper-jam", strips: "roastbeef", garlic: "garlic-confit", egg: "egg" };
    for (const c of hard) {
      const ids = [...c.dishes, ...c.news.map((n: any) => n.dish).filter(Boolean)];
      const trays = new Set(["aioli", "leaf", "tomato", "onion", "pickle", "fries", "drink", ...ids.flatMap((id: string) => D.DISHES[id].rest)]);
      for (const key of c.order.from) {
        expect(new Set(D.ORDERS[key]).size, key).toBe(D.ORDERS[key].length);
        for (const text of D.ORDERS[key]) {
          const d = D.orderDish(text), dish = D.DISHES[d.id];
          for (const k of [...d.fills, ...d.sides]) expect(trays.has(k), `${c.id} ${text}: ${k}`).toBe(true);
          for (const q of d.notes) expect(dish.veg.includes(q.k), text).toBe(!!q.off);       // off only what is in it, with only what is not
          const more = d.notes.filter((q: any) => !q.off && topping[q.k]).map((q: any) => topping[q.k]);
          const site = burgerLayers(D.MENU_ID[d.id], (i) => d.fills.includes(i === "lettuce" ? "leaf" : i === "pickles" ? "pickle" : i), more);
          expect(d.fills, text).toEqual(site.map((l) => l.picture).slice(1, -1));
        }
      }
    }
  });
  it("is not the same twice in a row", () => {
    for (const c of hard) for (const key of c.order.from) for (let seed = 1; seed < 6; seed++) expect(land(c.id, seed, key).s.big.order).not.toBe(key);
  });
  it("speaks shortly, with short hyphens only", () => {
    const { button, hint, told, angry } = D.WAITING;
    for (const text of [button, hint, ...told.flat(), ...angry.flat(), ...Object.values<string>(D.ORDER_SAY)]) {
      expect(text.length, text).toBeLessThanOrEqual(45);
      expect(text, text).not.toMatch(/[\u2013\u2014]/);
    }
  });
});

describe("the soldiers' order", () => {
  it("is served dish by dish, each for the goal, with relief after each and a bonus at the end", () => {
    const { game, s } = land("pesach");
    const big = s.big, before = s.served, gains: number[] = [], names: string[] = [];
    expect(big).toMatchObject({ kind: "soldier", copies: 10, copy: 1 });
    expect(s.bons).toEqual([big]);       // the window emptied before him
    for (let i = 0; i < 9000 && s.big; i++) {
      game.tick(0.05);
      const was = big.left, copy = big.copy;
      if (s.active === big) cook(game, s);
      if (s.big && big.copy > copy) expect(big.left).toBeGreaterThan(Math.min(was, big.total - 0.01));
      for (const b of s.bons) if (b.ask > 0) game.tell(b.no);
      for (const e of s.events.splice(0)) if (e.type === "served") { gains.push(e.gain); names.push(e.bon.name + e.bon.notes.map((q: any) => q.text)); expect(e.more).toBe(gains.length < 10); }
    }
    expect(gains).toHaveLength(10);
    expect(new Set(names).size).toBe(10);
    expect(s.served - before).toBe(10);
    expect(gains[9]).toBeGreaterThan(gains[8] + 200);
  });
  it("lets the player go to who waits and come back to it", () => {
    const { game, s, guest } = waiting();
    game.press("bun");
    expect(game.select(guest.no)).toBe(true);
    for (let i = 0; i < 1200 && s.bons.includes(guest); i++) { game.tick(0.05); if (s.active === guest) cook(game, s); }
    expect(s.hearts).toBe(3);
    expect(s.active).toBe(s.big);
    expect(s.big.bun).toBe(true);       // as he left it
  });
  it("costs one heart when it is lost, once, and the shift goes on to its end", () => {
    for (const c of hard) {
      const { game, s } = land(c.id, 3);
      s.big.left = 0.01;
      game.tick(0.05);
      expect([s.hearts, s.big]).toEqual([2, null]);
      let bigs = 0;
      for (let i = 0; i < 20000 && !s.over; i++) { game.tick(0.05); cook(game, s); bigs += s.events.splice(0).filter((e: any) => e.type === "bon" && e.bon.list).length; }
      expect(s.over).toBe(true);
      expect(bigs).toBe(0);
    }
  });
});

describe("who waits meanwhile", () => {
  it("calms down when he is told, once, and waits much longer", () => {
    const { game, s, guest } = waiting();
    const before = guest.left;
    expect(game.tell(s.big.no)).toBe(false);
    expect(game.tell(guest.no)).toBe(true);
    expect(game.tell(guest.no)).toBe(false);
    expect(guest.left).toBeGreaterThan(before * 2);
    expect(guest.mood).toBe("calm");
    expect(s.events.find((e: any) => e.type === "calm").say).toBeTruthy();
    s.events.length = 0;
    for (let i = 0; i < 200; i++) game.tick(0.05);
    expect(s.events.some((e: any) => e.type === "angry" && e.bon === guest)).toBe(false);
  });
  it("lets the cook breathe when the order is out: nobody new for more than four seconds", () => {
    for (const c of hard) for (let seed = 1; seed < 5; seed++) {
      const { game, s } = land(c.id, seed);
      for (let i = 0; i < 9000 && s.big; i++) { game.tick(0.05); for (const b of s.bons) if (b.ask > 0) game.tell(b.no); if (s.active === s.big) cook(game, s); }
      const from = s.t;
      s.events.length = 0;
      let at = 0;
      for (let i = 0; i < 1200 && !at && !s.over; i++) { game.tick(0.05); cook(game, s); if (s.events.splice(0).some((e: any) => e.type === "bon")) at = s.t; }
      if (!at) { expect(s.over, c.id).toBe(true); continue; } // on Passover eve the last guests may all be here already
      expect(at - from, c.id).toBeGreaterThan(4);
      expect(at - from, c.id).toBeLessThan(12);
    }
  });
  it("gets angry when nobody tells him, and then his time runs faster", () => {
    const { game, s, guest } = waiting();
    const before = guest.left;
    for (let i = 0; i < 200 && guest.ask > 0; i++) game.tick(0.05);
    expect(s.events.some((e: any) => e.type === "angry" && e.bon === guest)).toBe(true);
    expect(guest.face).toBe("mad");
    expect(guest.left).toBeGreaterThanOrEqual(before);       // his time stood while he waited for an answer
    const then = guest.left;
    expect(game.tell(guest.no)).toBe(false);
    game.tick(1);
    expect(then - guest.left).toBeCloseTo(D.WAITING.rate);
  });
  it("needs no word once the order is out", () => {
    const { game, s, guest } = waiting();
    for (let i = 0; i < 4000 && s.big; i++) { game.tick(0.05); if (guest.ask > 0) guest.ask = 5; cook(game, s); }
    expect(s.big).toBeNull();
    expect(guest.ask).toBe(0);
  });
});

const BEFORE = {
  thu: [620246180, 2255659159, 3547112588, 1724206706, 2338171328, 1805979939],
  free: [3937963760, 2932823386, 3199368515, 697569838, 3559562049, 8570685],
};


describe("the shifts", () => {
  /** a cook who makes mistakes, and all that happened: slips, times, words and points */
  const digest = (shift: string, seed: number) => {
    const game = BonRules(random(seed)), r = random(seed + 500), s = game.start({ shift });
    let wait = 0, hash = 2166136261;
    const add = (x: unknown) => { for (const c of JSON.stringify(x)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619) >>> 0; };
    while (!s.over && s.t < 1200) {
      game.tick(0.05);
      for (const e of s.events.splice(0)) if (e.type !== "heat") add([e.type, s.t.toFixed(2), e.gain ?? 0, e.say ?? "", e.bon ? [e.bon.no, e.bon.who, e.bon.name, e.bon.fills, e.bon.total.toFixed(4), e.bon.kind, e.bon.notes] : 0]);
      if ((wait -= 0.05) > 0) continue;
      if (s.power && r() < 0.2) game.use();
      const next = game.step(s.active);
      if (next) { wait = 0.4 + r() * 0.5; next.tap != null ? game.tap(next.tap) : game.press(r() < 0.03 ? "tomato" : next.press); }
    }
    add([s.points, s.served, s.won]);
    return hash;
  };
  it("always end, also for who never tells anybody and for who does nothing", () => {
    for (const c of hard) for (let seed = 1; seed < 8; seed++) for (const plays of [true, false]) {
      const game = BonRules(random(seed)), s = game.start({ shift: c.id });
      for (let i = 0; i < 12000 && !s.over; i++) { game.tick(0.05); if (plays) cook(game, s); }
      expect(s.over, c.id).toBe(true);
      if (s.won) expect(s.served).toBe(c.goal);
    }
  });
  // measured on the version before the soldiers' order. The endless one is the contest's: its limits (docs/sql/bon_contest.sql) fit exactly this game
  it("the endless one and thursday are exactly what they were", () => {
    const now = Object.fromEntries(["thu", "free"].map((id) => [id, [1, 2, 3, 4, 5, 6].map((seed) => digest(id, seed))]));
    expect(now).toEqual(BEFORE);
  });
});

describe("losing is fair", () => {
  /** a quick cook with no mistakes: who came first is first, the soldiers' order before all, about 0.4 of a second for a tap */
  const clean = (shift: string, seed: number, pace = 0.35) => {
    const game = BonRules(random(seed)), s = game.start({ shift });
    let wait = 0, seen: any = null, told = 0;
    for (let i = 0; i < 12000 && !s.over; i++) {
      game.tick(0.05);
      if ((wait -= 0.05) > 0 || !s.active || s.ending) continue;
      const ask = s.bons.find((b: any) => b.ask > 0 && b !== s.active);
      if (ask) { game.tell(ask.no); told++; wait = pace; continue; }
      const first = s.big || s.bons[0];
      if (first !== s.active) game.select(first.no);
      if (seen !== first) { seen = first; wait = pace; continue; }
      const meat = (b: any) => { const n = game.step(b); return n && (n.press === "patty" || n.press === "smash") ? n : null; };
      const next = game.step(s.active) || s.bons.map(meat).find(Boolean);
      if (next) { next.tap != null ? game.tap(next.tap) : game.press(next.press); wait = pace; }
    }
    return { s, told };
  };
  it("a quick cook with no mistakes passes every time, and hardly ever loses a heart", () => {
    for (const c of hard) {
      let hearts = 0;
      for (let seed = 1; seed <= 40; seed++) { const { s, told } = clean(c.id, seed); expect(s.won, `${c.id} ${seed}`).toBe(true); expect(told).toBeGreaterThan(0); hearts += 3 - s.hearts; }
      expect(hearts / 40, c.id).toBeLessThan(0.35);
    }
  });
  it("one lost heart never brings the next at once: whoever is left can still be served one after the other", () => {
    for (const c of hard) for (let seed = 1; seed < 8; seed++) {
      const { game, s } = land(c.id, seed);
      for (let i = 0; i < 1200 && s.bons.length < 3; i++) { game.tick(0.05); for (const b of s.bons) if (b.ask > 0) game.tell(b.no); }
      expect(s.bons).toHaveLength(3);
      for (const b of s.bons) b.left = 0.02;       // all three together
      game.tick(0.05);
      expect(s.hearts).toBe(2);
      const left = s.bons.map((b: any) => b.left).sort((a: number, b: number) => a - b);
      expect(left[0]).toBeGreaterThan(5);
      expect(left[1]).toBeGreaterThan(left[0] + 2);
    }
  });
});

describe("the quiet help", () => {
  it("comes after three losses in a row, a little more after five, and no more", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 50].map(D.patienceOf)).toEqual([1, 1, 1, 1.12, 1.12, 1.2, 1.2, 1.2]);
  });
  it("makes the guests of a week's shift wait longer, and never those of the endless one", () => {
    for (const c of D.SHIFTS) for (const [lost, times] of [[2, 1], [3, 1.12], [5, 1.2]]) {
      const first = (n: number) => { const game = BonRules(random(4)), s = game.start({ shift: c.id, lost: n }); while (!s.active) game.tick(0.05); return s.active.total; };
      expect(first(lost) / first(0), c.id).toBeCloseTo(c.goal ? times : 1);
    }
  });
  it("gives time and no points: the same dish at the same moment is worth no more", () => {
    const gain = (lost: number, late: number) => {
      const game = BonRules(random(4)), s = game.start({ shift: "sat", lost });
      while (!s.active || s.active.talk > 0) game.tick(0.05);
      const no = s.active.no;
      for (let i = 0; i < late * 20; i++) game.tick(0.05);
      for (let i = 0; i < 2000; i++) { game.tick(0.05); cook(game, s); const e = s.events.splice(0).find((q: any) => q.type === "served"); if (e) { expect(e.bon.no).toBe(no); return e.gain; } }
    };
    for (const late of [0, 4]) for (const lost of [3, 5]) expect(gain(lost, late)).toBeLessThanOrEqual(gain(0, late)!);
  });
  it("is kept by shift on the phone: a loss adds, a pass ends it, and the endless one is not counted", () => {
    const body = source.slice(source.indexOf("    function result() {"), source.indexOf("    /* for the site's anonymous count"));
    const mem: any = { stars: {}, lost: {} };
    const play = (id: string, won: boolean) => {
      const s = { shift: { id }, goal: id === "free" ? 0 : 5, points: 1, served: 1, won };
      new Function("R", "mem", "starsOf", "save", "myRank", "window", "localStorage", `let rankUp, best_, result_; ${body}; return result();`)(
        { state: () => s, stars: () => (won ? 1 : 0) }, mem, () => 0, () => {}, () => ({ at: 0 }), {}, { getItem() { throw new Error("blocked"); } });
    };
    for (let i = 0; i < 3; i++) play("wed", false);
    play("sat", false);
    play("free", false);
    expect(mem.lost).toEqual({ wed: 3, sat: 1 });
    play("wed", true);
    expect(mem.lost).toEqual({ sat: 1 });
  });
});

describe("the first days of the week", () => {
  const [sun, mon, tue, wed, thu] = D.SHIFTS;
  /** the whole shift by a cook with no mistakes; `log` gets the state after every step */
  const whole = (id: string, seed: number, log: (s: any) => void) => {
    const game = BonRules(random(seed)), s = game.start({ shift: id });
    for (let i = 0; i < 9000 && !s.over; i++) { game.tick(0.05); if (i % 9 === 0) cook(game, s); log(s); }
    return s;
  };
  it("sunday stays short and cannot be lost by a slow player", () => {
    expect(sun.goal).toBe(3);
    for (let seed = 1; seed < 8; seed++) {
      const game = BonRules(random(seed)), s = game.start({ shift: "sun" });
      for (let i = 0; i < 9000 && !s.over; i++) { game.tick(0.05); if (i % 40 === 0) cook(game, s); } // a tap every two seconds
      expect([s.won, s.hearts]).toEqual([true, 3]);
    }
  });
  it("two guests overlap from monday on, three only on thursday, and a wave ends with a small breath", () => {
    for (const c of [mon, tue, wed]) for (let seed = 1; seed < 6; seed++) {
      let most = 0, no = 0, waves = 0;
      const [size, rest] = c.wave, out: number[] = [];
      const s = whole(c.id, seed, (q) => {
        most = Math.max(most, q.bons.length);
        if (q.waves > waves) { waves = q.waves; out.push(q.t); }
        const last = Math.max(0, ...q.bons.map((b: any) => b.no));
        if (last > no) { no = last; if (out.length) expect(q.t - out[out.length - 1]).toBeGreaterThanOrEqual(rest - 0.1); }
      });
      expect(s.won, `${c.id} ${seed}`).toBe(true);
      expect(most, c.id).toBe(2);
      expect(waves, c.id).toBeGreaterThanOrEqual(1);
      expect(size).toBeLessThan(c.goal);
    }
    expect(thu.news.some((n: any) => n.max === 3)).toBe(true);
  });
  it("a changed dish may have two changes on tuesday and wednesday, never the same one twice, and not before", () => {
    const most: Record<string, number> = {};
    for (const c of [sun, mon, tue, wed]) for (let seed = 1; seed < 25; seed++) whole(c.id, seed, (q) => {
      for (const b of q.bons) { most[c.id] = Math.max(most[c.id] ?? 0, b.notes.length); expect(new Set(b.notes.map((n: any) => n.k)).size).toBe(b.notes.length); }
    });
    expect(most).toEqual({ sun: 0, mon: 0, tue: 2, wed: 2 });
  });
});
