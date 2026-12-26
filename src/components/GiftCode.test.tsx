import { useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hold = vi.hoisted(() => vi.fn());
vi.mock("@/lib/gameFriends", async (load) => ({ ...(await load<typeof import("@/lib/gameFriends")>()), holdGift: hold }));
vi.mock("@/hooks/useAvailability", () => ({ useAvailability: () => ({ isAvailable: () => true }) }));
import { GIFT_UNCHECKED, pickGift } from "@/lib/gameFriends";
import { GiftCode, type GiftChoice } from "./GiftCode";

const Box = () => { const [v, set] = useState<GiftChoice | null>(null); return <><GiftCode value={v} by="me" onChange={set} /><output>{JSON.stringify(v)}</output></>; };
const type = async (code: string) => { await act(async () => { fireEvent.change(screen.getByLabelText("קוד המתנה"), { target: { value: code } }); }); };
const toppings = () => screen.queryByText("בוחרים תוספת אחת להמבורגר:");

describe("gift code at checkout", () => {
  beforeEach(() => { localStorage.clear(); hold.mockReset(); render(<Box />); fireEvent.click(screen.getByText("🎁 יש לי קוד מתנה מהמשחק")); });
  it("says at once that a code is wrong, and offers no topping", async () => {
    hold.mockResolvedValue("הקוד לא נכון, בדקו שוב"); await type("1111 1111");
    expect(screen.getByText("הקוד לא נכון, בדקו שוב")).toBeTruthy(); expect(toppings()).toBeNull();
    expect(JSON.parse(document.querySelector("output")!.textContent!)).toMatchObject({ topping: "", ok: false });
  });
  it("offers the toppings for a right code, and takes the choice back when the code changes", async () => {
    hold.mockResolvedValue(null); await type("12345678"); expect(toppings()).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button")[0]); expect(JSON.parse(document.querySelector("output")!.textContent!).topping).not.toBe("");
    await type("1234567"); expect(toppings()).toBeNull(); expect(JSON.parse(document.querySelector("output")!.textContent!).topping).toBe("");
  });
  it("asks nothing before the code is whole, and does not stop a customer when there is no network", async () => {
    await type("1234"); expect(hold).not.toHaveBeenCalled();
    hold.mockResolvedValue(GIFT_UNCHECKED); await type("12345678"); expect(toppings()).toBeTruthy();
  });
});

describe("a gift picked ahead", () => {
  beforeEach(() => { localStorage.clear(); hold.mockReset().mockResolvedValue(null); localStorage.setItem("habikta_game_gift", JSON.stringify({ code: "12345678", until: new Date(Date.now() + 864e5).toISOString() })); });
  const out = () => JSON.parse(document.querySelector("output")!.textContent!);
  it("goes into the order by itself", async () => {
    pickGift("ביצת עין"); await act(async () => { render(<Box />); });
    expect(out()).toMatchObject({ code: "1234 5678", topping: "ביצת עין", ok: true });
  });
  it("is left open when nothing was picked, or when the code is no longer good", async () => {
    await act(async () => { render(<Box />); }); expect(out()).toBeNull(); cleanup();
    pickGift("ביצת עין"); hold.mockResolvedValue("הקוד הזה כבר נוצל"); await act(async () => { render(<Box />); }); expect(out()).toBeNull();
  });
});
