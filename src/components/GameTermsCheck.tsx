import { RULES_PATH } from "@/lib/gameTerms";
import type { ContestGame } from "@/lib/gameContest";

export const GameTermsCheck = ({ checked, onChange, game = "field" }: { game?: ContestGame; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="mt-4 flex min-h-[44px] cursor-pointer items-center justify-center gap-3 text-[15px]">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-6 w-6 shrink-0 accent-[#d97706]" />
    <span>קראתי ואני מאשר/ת את <a href={RULES_PATH[game]} target="_blank" rel="noopener" className="font-bold underline underline-offset-4">תקנון התחרות</a></span>
  </label>
);
