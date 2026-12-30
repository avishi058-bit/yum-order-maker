import { describe, expect, it } from "vitest";
import source from "../../public/games-app/bon.js?raw";
import { burgerLayers, LAYERS, layersOfCartItem } from "./burgerStack";
import { menuItems } from "@/data/menu";

// the game is a plain script of the games page: run it with a window of its own
const win: Record<string, any> = {};
new Function("window", source)(win);
const { BonData: D, BonRules } = win;

describe("the order slips game", () => {
  it("draws with the site's picture sizes", () => {
    for (const [k, v] of Object.entries(D.LAYERS)) expect(v, k).toEqual(LAYERS[k as keyof typeof LAYERS]);
  });
  it("builds every dish from what the menu puts in it, in the site's order", () => {
    for (const [id, dish] of Object.entries<any>(D.DISHES)) {
      const menuId = D.MENU_ID[id];
      expect(menuItems.find((m) => m.id === menuId)?.name).toBe(dish.name);
      const has = new Set<string>(dish.veg);
      const site = layersOfCartItem(menuId, [], [], () => true).map((l) => l.picture).slice(1, -1);
      expect(D.layersOf(id, (k: string) => has.has(k)), id).toEqual(site);
      expect(burgerLayers(menuId, (i) => has.has(i === "lettuce" ? "leaf" : i === "pickles" ? "pickle" : i), []).map((l) => l.picture).slice(1, -1)).toEqual(site);
    }
  });
  it("has short, different jokes for the reviews and for the boss, with short hyphens only", () => {
    const reviews = D.REVIEWS.flatMap(([one, many]: [string | string[], string]) => [...[one].flat(), many]);
    for (const text of [...reviews, ...D.BOSS, ...D.BOSS_HOT]) {
      expect(text.length, text).toBeLessThanOrEqual(45);
      expect(text, text).not.toMatch(/[\u2013\u2014]/);
    }
    // no two the same for one kind of guest
    for (const pick of [(o: string | string[]) => [o].flat()[0], (o: string | string[]) => [o].flat().pop()!]) {
      const ones = D.REVIEWS.map(([one]: [string | string[], string]) => pick(one));
      expect(new Set(ones).size).toBe(ones.length);
    }
    expect(new Set(D.REVIEWS.map((r: string[]) => r[1])).size).toBe(D.REVIEWS.length);
    expect(new Set([...D.BOSS, ...D.BOSS_HOT]).size).toBe(D.BOSS.length + D.BOSS_HOT.length);
  });
  // plays like a cook who makes no mistakes and never waits
  const play = (opts: object, until: (s: any) => boolean, seconds = 600) => {
    const game = BonRules(() => 0.5);
    const s = game.start(opts);
    for (let i = 0; i < seconds * 20 && !s.over && !until(s); i++) {
      game.tick(0.05);
      for (const b of s.bons) if (b.ask > 0) game.tell(b.no);       // who came during the soldiers' order
      const next = game.step(s.active);
      if (next && !until(s)) next.tap != null ? game.tap(next.tap) : game.press(next.press);
    }
    return { game, s };
  };
  it("grills a patty on both sides, and only then puts it in the burger", () => {
    const game = BonRules(() => 0.5);
    const s = game.start({ shift: "sun" });
    for (let i = 0; i < 40; i++) game.tick(0.05);
    const bon = s.active;
    expect(bon.id).toBe("classic");
    game.press("patty");
    expect(game.tap(0)).toBe(false); // still raw
    for (let i = 0; i < 80; i++) game.tick(0.05);
    expect(game.tap(0)).toBe(true); // turned over
    for (let i = 0; i < 80; i++) game.tick(0.05);
    expect(game.tap(0)).toBe(false); // the bottom bun comes first
    game.press("bun");
    expect(game.tap(0)).toBe(true);
    expect(bon.placed[bon.fills.indexOf("patty")]).toBe(true);
    expect(bon.perfect).toBe(1);
  });
  it("burns a patty that is forgotten, and a tap throws it away", () => {
    const game = BonRules(() => 0.5);
    const s = game.start({ shift: "sat" });
    game.press("patty");
    for (let i = 0; i < 400; i++) game.tick(0.05);
    expect(s.grill[0].state).toBe("burnt");
    game.tap(0);
    expect(s.grill[0]).toBeNull();
  });
  it("makes smash from two meat balls: pressed soon it is crispy, late is only thicker, and both go up together", () => {
    for (const wait of [0, 30]) {
      const game = BonRules(() => 0.5);
      const s = game.start({ shift: "mon" });
      for (let i = 0; i < 40; i++) game.tick(0.05);
      s.active.left = 99; // only the meat is late here, not the guest
      game.press("bun");
      game.press("smash");
      for (let i = 0; i < wait * 20; i++) game.tick(0.05);
      game.tap(0);
      game.tap(0);
      expect(s.grill[0].side).toBe(1);
      expect(s.points).toBe(wait ? 0 : 20);
      for (let i = 0; i < 50; i++) game.tick(0.05);
      game.tap(0);
      for (let i = 0; i < 50; i++) game.tick(0.05);
      game.tap(0);
      expect(s.active.fills.every((f: string, i: number) => f !== "smash" || s.active.placed[i])).toBe(true);
    }
  });
  it("a wrong ingredient costs time only once", () => {
    const game = BonRules(() => 0.5);
    const s = game.start();
    game.tick(1);
    game.press("bun");
    const before = s.active.left;
    game.press("egg");
    game.press("egg");
    expect(before - s.active.left).toBeCloseTo(1.5);
  });
  it("every shift can be finished with a star, and the next one brings something new", () => {
    for (const c of D.SHIFTS.filter((q: any) => q.goal)) {
      const { game, s } = play({ shift: c.id }, () => false);
      expect(s.won, c.id).toBe(true);
      expect(s.served).toBe(c.goal);
      expect(game.stars(), c.id).toBeGreaterThan(0);
      for (const n of c.news) expect(n.n).toBeLessThan(c.goal);
    }
  });
  it("makes the first shift three dishes, with the boss and a talking guest as a joke in the last one", () => {
    const sun = D.SHIFTS[0];
    expect(sun.goal).toBe(3);
    const game = BonRules(() => 0.5);
    const s = game.start({ shift: "sun" });
    const bosses: number[] = [], guests: any[] = [];
    let gone = 0;
    for (let i = 0; i < 4000 && !s.over; i++) {
      game.tick(0.05);
      for (const e of s.events.splice(0)) {
        if (e.type === "boss") { expect(e.say).toBe("מה זה החיוך הזה? יש לקוחות!"); bosses.push(s.served); gone = s.t; }
        if (e.type === "bon") guests.push({ ...e.bon, at: s.t });
      }
      const next = game.step(s.active);
      if (next) next.tap != null ? game.tap(next.tap) : game.press(next.press);
    }
    expect(s.won).toBe(true);
    expect(s.hearts).toBe(3);
    expect(bosses).toEqual([2]);
    expect(guests).toHaveLength(3);
    expect(guests[2].say).toBe("אמרו לי שיש פה מישהו חדש. נראה: קלאסי");
    expect(guests[0].say).not.toContain("מישהו חדש");
    expect(guests[1].say).not.toContain("מישהו חדש");
    // the guest comes only after the boss has left (1.8 seconds on the screen), and waits as long as any other
    expect(guests[2].at - gone).toBeGreaterThan(1.8);
    expect(guests[2].total).toBeCloseTo(guests[1].total, 0);
    expect(D.SHIFTS.filter((c: any) => c.surprise).map((c: any) => c.id)).toEqual(["sun"]);
  });
  it("starts gently: one guest at a time, and no regulars before the fifth shift or the third minute", () => {
    const [sun, mon, tue, wed] = D.SHIFTS;
    expect(sun.news).toEqual([]);
    for (const c of [sun, mon, tue, wed]) expect(JSON.stringify(c)).not.toContain('"reg"');
    const free = D.SHIFTS.find((c: any) => c.id === "free");
    expect(Math.min(...free.news.filter((n: any) => n.reg).map((n: any) => n.at))).toBeGreaterThanOrEqual(180);
  });
  it("a regular says all of it the first time and only 'the usual' after that; remembering pays, a mistake never costs a heart", () => {
    const first = play({ shift: "thu" }, (s) => s.active?.reg === "yossi").s;
    expect(first.active.first && !first.active.secret).toBe(true);
    const { game, s } = play({ shift: "thu", known: ["yossi"] }, (q) => q.active?.reg === "yossi");
    const bon = s.active;
    expect(bon.secret).toBe(true);
    expect(bon.say).toContain("הקבוע");
    expect(bon.say).not.toContain("חמוצים");
    game.press("bun");
    s.events.length = 0;
    game.press("pickle");
    expect(s.events.find((e: any) => e.type === "wrong").msg).toContain("שכחת");
    expect(s.hearts).toBe(3);
    expect(game.peek()).toBe(true);
    expect(game.peek()).toBe(false); // one look for every slip
  });
  it("the regulars order real dishes, and no other guest has their name", () => {
    for (const r of Object.values<any>(D.REGULARS)) {
      const d = D.DISHES[r.dish];
      if (r.off) expect(d.veg).toContain(r.off);
      if (r.on) expect(d.extra).toContain(r.on);
      expect(D.NAMES).not.toContain(r.name);
    }
    expect(new Set(D.NAMES).size).toBe(D.NAMES.length);
  });
  it("the pictures in the folder are the ones the game asks for", () => {
    const files = Object.keys(import.meta.glob("../../public/games-app/bon/*.webp")).map((f) => f.split("/").pop()!.replace(".webp", ""));
    expect(D.HAVE.filter((k: string) => !D.EXTRA.includes(k))).toEqual([]);
    expect(files.filter((f) => D.EXTRA.includes(f)).sort()).toEqual([...D.HAVE].sort());
  });
  it("the music gets tenser from shift to shift, and with the time in the endless one", () => {
    const { tensionOf } = win.BonTune;
    const week = D.SHIFTS.filter((c: any) => c.goal).map((c: any) => tensionOf(BonRules().start({ shift: c.id })));
    expect(week[0]).toBe(0);
    expect(week[week.length - 1]).toBe(1);
    for (let i = 1; i < week.length; i++) expect(week[i]).toBeGreaterThan(week[i - 1]);
    const free = BonRules().start();
    const at = (t: number) => tensionOf({ ...free, t });
    expect(at(0)).toBe(0);
    expect(at(200)).toBeGreaterThan(at(60));
    expect(at(2000)).toBe(1);
  });
  it("the tune has a long form that breathes: several parts, rests, a near-silent bar before a new part, nothing too high", () => {
    const { barOf, FORM, SECTIONS, CHORD } = win.BonTune;
    const bars = Array.from({ length: 256 }, (_, i) => barOf(i));
    expect(Object.keys(SECTIONS).length).toBeGreaterThanOrEqual(4);
    for (const part of Object.values<any>(SECTIONS)) {
      expect(part.tune).toHaveLength(8);
      for (const bar of part.tune) if (bar) expect(bar).toHaveLength(8);
      for (const c of part.chords.split(" ")) expect(CHORD[c], c).toBeDefined();
      expect(part.chords.split(" ")).toHaveLength(8);
    }
    const share = bars.filter((b) => b.notes.some(Boolean)).length / bars.length;
    expect(share).toBeGreaterThan(0.5);
    expect(share).toBeLessThan(0.67);
    for (const b of bars) for (const n of b.notes) if (n) expect(n >= 48 && n <= 77, String(n)).toBe(true);
    FORM.forEach((f: any, i: number) => {
      if (f.hush == null) return;
      expect(barOf(i * 8 + f.hush).mood).toBe("hush");
      expect(barOf(i * 8 + f.hush).notes.some(Boolean)).toBe(false);
    });
    // nothing repeats exactly before two whole rounds of the form: minutes at the calm tempo (2.4 seconds a bar)
    const all = bars.map((b) => JSON.stringify([b.section, b.chord, b.notes, b.mood, b.fill]));
    const period = Array.from({ length: 128 }, (_, i) => i + 1).find((n) => all.slice(0, 128).every((b, i) => b === all[i + n]));
    expect(period).toBe(128);
  });
  it("the music starts calm, fills up and speeds up only with the game, and is silent when muted", () => {
    const made: string[] = [];
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
    const node = (kind: string) => {
      made.push(kind);
      const n: any = { gain: param(), frequency: param(), Q: param(), playbackRate: param(), connect: (to: any) => to, disconnect() {}, start() {}, stop() {} };
      return n;
    };
    const ac = {
      state: "running", sampleRate: 8000, currentTime: 0, destination: {},
      createGain: () => node("gain"), createOscillator: () => node("osc"), createBiquadFilter: () => node("filter"), createBufferSource: () => node("source"),
      createBuffer: (_: number, length: number) => { const d = new Float32Array(length); return { getChannelData: () => d }; },
    };
    const S = { on: false, ac };
    const M = win.BonMusic(S);
    const play = (id: string, secs: number, slips: number) => {
      const s = BonRules().start({ shift: id });
      const bons = Array.from({ length: slips }, () => ({ left: 20, talk: 0 }));
      for (let t = 0; t < secs; t += 0.1) { ac.currentTime += 0.1; M.step({ ...s, bons }); }
      return M.info();
    };
    expect(play("sun", 2, 1).playing).toBe(false);
    expect(made).toEqual([]);
    S.on = true;
    expect(play("sun", 10, 1)).toMatchObject({ bpm: 100, level: 1, heat: 0, urgent: false, playing: true });
    expect(made.filter((k) => k === "filter").length).toBeGreaterThan(0);
    M.stop();
    expect(M.info().playing).toBe(false);
    M.reset();
    const hard = play("pesach", 10, 3);
    expect(hard).toMatchObject({ level: 3, heat: 1, playing: true });
    expect(hard.bpm).toBeGreaterThan(100);
    expect(hard.bpm).toBeLessThanOrEqual(144);
    M.stop();
  });
  it("ends the week with the two hard days, each with what its guests say", () => {
    const days = D.SHIFTS.filter((c: any) => c.goal);
    expect(days.map((c: any) => c.id)).toEqual(["sun", "mon", "tue", "wed", "thu", "sat", "fast", "pesach"]);
    expect(days.filter((c: any) => c.hard).map((c: any) => c.id)).toEqual(["fast", "pesach"]);
    expect(D.SHIFTS[D.SHIFTS.length - 1].id).toBe("free");
    for (const c of days.slice(-2)) {
      expect(c.max).toBe(3);
      expect(c.slots).toBe(3);
      for (const text of [...c.lines.flat(), ...c.news.map((n: any) => n.say ?? "")]) expect(text).not.toMatch(/[\u2013\u2014]/);
      const { s } = play({ shift: c.id }, (q) => !!q.active && c.lines.flat().some((l: string) => q.active.say.includes(l.replace("{d}", "").trim())));
      expect(s.over, c.id).toBe(false);
    }
    expect(new Set(days[7].dishes)).toEqual(new Set(Object.keys(D.DISHES)));       // Passover eve has every dish
  });
  it("is over after three slips run out of time", () => {
    const game = BonRules(() => 0.5);
    const s = game.start();
    for (let i = 0; i < 20000 && !s.over; i++) game.tick(0.05);
    expect(s.over && !s.won).toBe(true);
    expect(s.hearts).toBe(0);
    expect(game.stars()).toBe(0);
  });
  it("gives a rank by the stars of the week together", () => {
    const names = [0, 2, 3, 6, 7, 11, 12, 17, 18, 23, 24].map((n) => D.rankOf(n).name);
    expect(names).toEqual(["על הכלים", "על הכלים", "על הצ׳יפסר", "על הצ׳יפסר", "על הסמאש", "על הסמאש", "על הפלנצ׳ה", "על הפלנצ׳ה", "אחמ״ש", "אחמ״ש", "אבישי מפחד ממך"]);
    expect(D.rankOf(0)).toMatchObject({ next: "על הצ׳יפסר", left: 3, part: 0 });
    expect(D.rankOf(11)).toMatchObject({ next: "על הפלנצ׳ה", left: 1 });
    expect(D.rankOf(24)).toMatchObject({ next: "", left: 0 });
    expect(D.SHIFTS.filter((c: any) => c.goal).length * 3).toBe(D.RANKS[D.RANKS.length - 1][0]);
  });
  it("says 'almost' only when it was close", () => {
    const shift = { goal: 8, stars: [1000, 2000] };
    const of = (o: object) => D.almostOf({ shift, won: true, stars: 1, hearts: 3, served: 8, points: 0, old: 0, ...o });
    expect(of({ points: 850 })).toEqual({ text: "כמעט! עוד 150 נקודות והיה לך עוד כוכב", again: true });
    expect(of({ points: 999 })).toEqual({ text: "כמעט! עוד נקודה אחת והיה לך עוד כוכב", again: true });
    expect(of({ points: 849 })).toBeNull();
    expect(of({ stars: 2, points: 1700 })?.text).toBe("כמעט! עוד 300 נקודות והיה לך עוד כוכב");
    expect(of({ stars: 2, points: 1699 })).toBeNull();
    expect(of({ stars: 2, points: 1900, hearts: 2 })).toBeNull(); // the third star needs every heart too
    expect(of({ stars: 3, points: 2500 })).toBeNull();
    expect(of({ won: false, stars: 0, served: 7 })).toEqual({ text: "כמעט! עוד מנה אחת והמשמרת שלך", again: false });
    expect(of({ won: false, stars: 0, served: 6 })?.text).toBe("כמעט! עוד 2 מנות והמשמרת שלך");
    expect(of({ won: false, stars: 0, served: 5 })).toBeNull();
    const free = (points: number, old: number) => D.almostOf({ shift: {}, won: false, stars: 0, hearts: 0, served: 20, points, old })?.text ?? null;
    expect(free(850, 1000)).toBe("כמעט! עוד 151 נקודות והיה לך שיא");
    expect(free(999, 1000)).toBe("כמעט! עוד 2 נקודות והיה לך שיא");
    expect(free(1000, 1000)).toBe("כמעט! עוד נקודה אחת והיה לך שיא");
    expect(free(849, 1000)).toBeNull();
    expect(free(1001, 1000)).toBeNull();
    expect(free(0, 0)).toBeNull();
  });
  it("has Avishai praise after ten dishes in a row, once in a shift, over shifts", () => {
    const run = D.praiseRun();
    const out = (n: number, s: object = { shift: {}, served: 5, won: false }) => Array.from({ length: n }, () => run.served(s)).filter(Boolean).length;
    expect(out(9)).toBe(0);
    run.shift(); // the row goes on in the next shift
    expect(out(1)).toBe(1);
    expect(out(30)).toBe(0); // once in a shift
    run.shift();
    run.spoil(); // binned, or a guest lost
    expect(out(9)).toBe(0);
    expect(out(1)).toBe(1);
    run.shift();
    expect(out(12, { shift: {}, served: 5, won: true })).toBe(0); // not on the last dish
    expect(out(1, { shift: { surprise: { after: 2 } }, served: 2, won: false })).toBe(0); // not on the joke
    expect(out(1)).toBe(1);
    expect(D.PRAISE).toHaveLength(3);
    for (const text of D.PRAISE) expect(text).not.toMatch(/[\u2013\u2014]/);
  });

});
