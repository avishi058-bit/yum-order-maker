import { describe, expect, it } from "vitest";
import source from "../../public/games-app/bon-letter.js?raw";
import game from "../../public/games-app/bon.js?raw";
import contest from "../../public/games-app/bon-contest.js?raw";
import gift from "../../public/games-app/bon-gift.js?raw";

const win: Record<string, any> = {};
new Function("window", source)(win);
const base = { served: 7, t: 120, meat: 0, guests: 3, woman: false, wrong: 0, onion: 0 };
const write = (o: object = {}, roll = 0) => win.BonLetter.write({ ...base, ...o }, () => roll);
const every = (o: object) => Array.from({ length: 20 }, (_, i) => write(o, i / 20).why as string);

it("has no script of the kitchen that fails to load", () => {
  for (const code of [source, game, contest, gift]) expect(() => new Function(code)).not.toThrow();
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
  it("names the onion only when it was put where nobody asked, after several mistakes", () => {
    expect(every({ wrong: 5, onion: 0 }).join()).not.toContain("בצל");
    expect(every({ wrong: 2, onion: 1 }).join()).not.toContain("בצל");
    expect(write({ wrong: 3, onion: 1 }).why).toBe("3 לקוחות שהלכו רעבים, בצל במקום שאף אחד לא ביקש וחיוך מיותר.");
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
    for (const t of [20, 200]) for (const why of every({ t, meat: 5, wrong: 9, onion: 3, woman: true }))
      expect(why.split(/, | ו(?=חיוך|הסתכלות|לקוחה|הפח)/).length + (t < 40 ? 1 : 0)).toBe(3);
  });
  it("uses short hyphens only, and the old words of the crash are gone", () => {
    expect(source).not.toMatch(/[\u2013\u2014]/);
    expect(game).not.toContain("קרס הסרוויס");
  });
  it("does not promise the prize to the first place before the owner approved it", () => {
    expect(contest).toContain("c.me.approved ? `ניצחת! מראים את המסך הזה בהבקתה ומקבלים ${c.prize}` : `מקום ראשון! הבקתה בודקת את התוצאה, ואז ה${c.prize} שלך`");
  });
});
