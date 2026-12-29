import { describe, expect, it } from "vitest";
import source from "../../public/games-app/bon.js?raw";
import { dishFromLink } from "./dishLink";

const all = () => true;
const win: Record<string, any> = {};
new Function("window", source)(win);

describe("a link to a dish", () => {
  it("knows every dish the order slips game links to", () => {
    for (const id of Object.values<string>(win.BonData.MENU_ID)) expect(dishFromLink(`?dish=${id}`, all)?.id).toBe(id);
  });
  it("ignores an unknown id, a dish that is not a burger, one that has run out, and no link at all", () => {
    expect(dishFromLink("?dish=nothing", all)).toBeNull();
    expect(dishFromLink("?dish=friends-deal", all)).toBeNull();
    expect(dishFromLink("?dish=avishai", (id) => id !== "avishai")).toBeNull();
    expect(dishFromLink("", all)).toBeNull();
  });
});
