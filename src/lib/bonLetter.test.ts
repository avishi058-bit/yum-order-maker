import { describe, expect, it, vi } from "vitest";
import source from "../../public/games-app/bon-letter.js?raw";
import game from "../../public/games-app/bon.js?raw";
import contest from "../../public/games-app/bon-contest.js?raw";
import gift from "../../public/games-app/bon-gift.js?raw";
import touch from "../../public/games-app/bon-touch.js?raw";
import { waitsForOwner } from "./gameContest";

const win: Record<string, any> = {};
new Function("window", source)(win);
const base = { served: 7, t: 120, meat: 0, guests: 3, woman: false, wrong: 0, odd: "" };
const write = (o: object = {}, roll = 0) => win.BonLetter.write({ ...base, ...o }, () => roll);
const every = (o: object) => Array.from({ length: 20 }, (_, i) => write(o, i / 20).why as string);

it("has no script of the kitchen that fails to load", () => {
  for (const code of [source, game, contest, gift, touch]) expect(() => new Function(code)).not.toThrow();
});

it("counts a finger as a person and a script as a script", () => {
  const w: Record<string, any> = {};
  new Function("window", touch)(w);
  expect(w.BonTouch.signs()).toBeNull();
  w.BonTouch.start();
  document.body.innerHTML = '<div id="bon"><button></button></div><button id="go"></button>';
  document.querySelector<HTMLElement>("#bon button")!.click();
  document.getElementById("go")!.click();       // the game presses its own start button: not on the board
  document.querySelector("#bon button")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  expect(w.BonTouch.signs()).toMatchObject({ n: 1, fake: 1, clicks: 0, soft: 1 });
});

describe("a browser that says it is an agent", () => {
  const auto = (nav: object) => {
    const w: Record<string, any> = {};
    new Function("window", "document", "navigator", touch)(w, { addEventListener: () => {} }, nav);
    return w.BonTouch.auto(nav);
  };
  const ua = (s: string) => ({ webdriver: false, userAgent: s });
  it("catches the agent and headless Chrome, and a driven browser", () => {
    expect(auto(ua("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-Agent/1.0) Chrome/159.0.0.0 Safari/537.36"))).toBe(true);
    expect(auto(ua("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36"))).toBe(true);
    expect(auto({ webdriver: true, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159.0.0.0 Safari/537.36" })).toBe(true);
  });
  it("lets ordinary browsers play, in-app browsers included", () => {
    const ordinary = [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.0.0",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 BytedanceWebview/d8a21c6 musical_ly_33.0.0 JsSdk/1.0 NetType/WIFI Channel/App Store ByteLocale/he Region/IL",
      "Mozilla/5.0 (Linux; Android 14; SM-A536B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36 trill_2023 BytedanceWebview/d8a21c6",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBDV/iPhone15,2;FBSV/18.0;FBAN/FBIOS;FBLC/he_IL]",
      "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/460.0.0.0.0;]",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:130.0) Gecko/20100101 Firefox/130.0",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0",
      "Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; Trident/6.0)",
    ];
    for (const s of ordinary) expect(auto(ua(s))).toBe(false);
  });
});

describe("software does not play", () => {
  const load = (auto?: boolean) => {
    const w: Record<string, any> = {}, listeners: Record<string, (e: object) => void> = {};
    new Function("window", "document", "navigator", touch)(w, { addEventListener: (type: string, f: (e: object) => void) => { listeners[type] = f; } }, { webdriver: auto });
    const caught = vi.fn();
    w.BonTouch.start(caught);
    const send = (type: string, isTrusted: boolean, times = 1, board = true) => {
      for (let i = 0; i < times; i++) listeners[type]({ type, isTrusted, target: { closest: () => (board ? {} : null) } });
    };
    return { api: w.BonTouch, caught, send };
  };
  const allowed = (play: (send: ReturnType<typeof load>["send"]) => void) => {
    const { api, caught, send } = load();
    play(send);
    expect(caught).not.toHaveBeenCalled();
    expect(api.bot(api.signs())).toBe(false);
  };

  it("lets a finger, a keyboard, a screen reader and a few stray events of a script play", () => {
    allowed((send) => { send("pointerdown", true, 40); send("click", true, 40); });
    allowed((send) => { send("keydown", true, 40); send("click", true, 20); });
    allowed((send) => send("click", true, 40));
    allowed((send) => { send("pointerdown", true, 10); send("pointerdown", false, 4); send("click", false, 4); });
    allowed((send) => { send("pointerdown", false, 2); send("click", false, 2); });
    allowed((send) => send("click", false, 10, false));       // the game presses its own buttons, outside the board
  });
  it("allows what has no signs", () => {
    const { api } = load();
    for (const signs of [null, undefined, {}, { n: 5 }, { fake: 5 }, { soft: 5 }]) expect(api.bot(signs)).toBe(false);
  });
  it("catches a driven browser", () => {
    const { api, caught, send } = load(true);
    expect(api.bot({ auto: true })).toBe(true);
    send("pointerdown", true);
    expect(caught).toHaveBeenCalled();
  });
  it("catches a script's clicks on the board and its made-up taps, on the third one", () => {
    for (const type of ["click", "pointerdown", "keydown"]) {
      const { caught, send } = load();
      send(type, false, 2);
      expect(caught).not.toHaveBeenCalled();
      send(type, false);
      expect(caught).toHaveBeenCalledTimes(1);
    }
  });
});

describe("the letter of dismissal", () => {
  it("counts the dishes in the singular and in the plural", () => {
    expect([0, 1, 2, 30].map((served) => write({ served }).held)).toEqual(["לא החזקת אפילו מנה אחת.", "החזקת מנה אחת.", "החזקת 2 מנות.", "החזקת 30 מנות."]);
  });
  it("counts the patties and the guests in the singular and in the plural", () => {
    expect(write({ meat: 1 }).why).toBe("3 לקוחות שהלכו רעבים, קציצה אחת שהלכה לפח וחיוך מיותר.");
    expect(write({ meat: 4, guests: 1 }).why).toBe("לקוח אחד שהלך רעב, 4 קציצות שהלכו לפח וחיוך מיותר.");
    expect(write().why).toBe("3 לקוחות שהלכו רעבים וחיוך מיותר.");
    expect(write({ guests: 0 }).why).toBe("חיוך מיותר.");
  });
  it("names what was put where nobody asked, only after several mistakes", () => {
    expect(every({ wrong: 5, odd: "" }).join()).not.toContain("במקום");
    expect(every({ wrong: 2, odd: "בצל" }).join()).not.toContain("במקום");
    expect(write({ wrong: 3, odd: "חמוצים" }).why).toBe("3 לקוחות שהלכו רעבים, חמוצים במקום שאף אחד לא ביקש וחיוך מיותר.");
  });
  it("tells of speed only under 40 seconds, and of the bin and the woman only when they were there", () => {
    expect(write({ t: 39, meat: 2 }).why).toBe("2 קציצות שהלכו לפח וחיוך מיותר. שברת שיא. של מהירות פיטורים.");
    expect(write({ t: 40 }).why).not.toContain("שיא");
    expect(every({ meat: 1 }).join()).not.toContain("הפח הגיש");
    expect(every({ meat: 2 }).join()).toContain("והפח הגיש תלונה על עומס");
    expect(every({}).join()).not.toContain("לקוחה");
    expect(every({ woman: true }).join()).toContain("ולקוחה שביקשה את הכוכב בחזרה");
  });
  it("never has more than three reasons", () => {
    for (const t of [20, 200]) for (const why of every({ t, meat: 5, wrong: 9, odd: "בצל", woman: true }))
      expect(why.split(/, | ו(?=חיוך|הסתכלות|לקוחה|הפח)/).length + (t < 40 ? 1 : 0)).toBe(3);
  });
  it("uses short hyphens only, and the old words of the crash are gone", () => {
    expect(source).not.toMatch(/[\u2013\u2014]/);
    expect(game).not.toContain("קרס הסרוויס");
  });
  it("does not promise the prize to the first place before the owner approved it", () => {
    expect(contest).toContain("c.pending ? `מקום ראשון! הבקתה בודקת את התוצאה, ואז ה${c.prize} שלך` : `ניצחת! מראים את המסך הזה בהבקתה ומקבלים ${c.prize}`");
    const c = { prize: "x", ends: "", over: true, top: [{ name: "n", score: 5 }], me: null };
    expect([waitsForOwner(c), waitsForOwner({ ...c, approved: true }), waitsForOwner({ ...c, over: false }), waitsForOwner({ ...c, top: [] })]).toEqual([true, false, false, false]);
  });
});
