// "לכל הטבלה": a contest down to place 50: the tractor's (src/pages/Games.tsx) and the kitchen's (src/hooks/useBonContest.tsx).
import { useEffect, useState } from "react";
import { SignInSheet, SheetTitle, SheetSub, SheetButton } from "@/components/auth/SignInSheet";
import { getTable, type ContestGame, type Table } from "@/lib/gameContest";

const TractorTableSheet = ({ prizes, onClose, game = "field", note, closed, join }: {
  prizes: (string | null | undefined)[]; onClose: () => void; game?: ContestGame;
  /** what the contest is about, over the table */ note?: string;
  /** over, and the results are still being checked: only the note, no names */ closed?: boolean;
  /** a saved score of someone who has not joined yet */ join?: { own: number; onJoin: () => void } | null;
}) => {
  const [table, setTable] = useState<Table | null | undefined>(undefined); // undefined: still loading
  useEffect(() => {
    if (closed) return;
    let open = true;
    void getTable(game).then((t) => open && setTable(t));
    return () => { open = false; };
  }, [game, closed]);
  const show = (score: number) => game === "bon" ? score.toLocaleString("he-IL") : score;
  const below = !closed && table?.me && !table.rows.some((r) => r.me) ? table.me : null;

  return (
    <SignInSheet labelledBy="table-title" onClose={onClose}>
      <SheetTitle id="table-title">טבלת התחרות</SheetTitle>
      <SheetSub>{note}{!closed && <>{note && <br />}עד מקום 50</>}</SheetSub>
      {closed ? null : !table?.rows.length ? (
        <p role="status" className="mt-6 text-center text-[1rem] text-[#57534e]">
          {table === undefined ? "טוענים..." : table ? "עוד אין שיאים בטבלה" : "הטבלה המלאה לא זמינה כרגע, נסו שוב מאוחר יותר"}
        </p>
      ) : (
        <table tabIndex={0} aria-labelledby="table-title" className="mt-4 w-full border-separate border-spacing-0 overflow-hidden rounded-2xl border border-[#e7e2dc] bg-white text-[1rem]">
          <thead className="sr-only"><tr><th>מקום</th><th>שם</th><th>שיא</th></tr></thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.rank} aria-current={r.me || undefined} className={r.me ? "bg-[#ffe7b0] font-bold" : ""}>
                <td className="w-[2.75rem] border-b border-[#f1ede8] py-2 pr-3 align-middle font-black text-[#b45309]">{r.rank}</td>
                <td className="w-full border-b border-[#f1ede8] px-2 py-2 text-right [overflow-wrap:anywhere]">
                  {r.name}{r.me && <span className="sr-only"> (השורה שלך)</span>}
                  {prizes[r.rank - 1] && <span className="mr-2 inline-block rounded-lg bg-[#ffd23c] px-2 text-[0.8125rem] font-bold">{prizes[r.rank - 1]}</span>}
                </td>
                <td className={`${game === "bon" ? "w-[5.5rem]" : "w-[4rem]"} border-b border-[#f1ede8] py-2 pl-3 text-left font-black tabular-nums`}>{show(r.score)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {/* always in reach, however long the list */}
      <div className="sticky -bottom-7 -mx-6 -mb-7 bg-[#faf8f5] px-6 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] [&>button]:mt-2">
        {below && (
          <p className="flex items-center gap-3 rounded-2xl bg-[#ffe7b0] px-3 py-2 text-[1rem] font-bold">
            <span className="font-black text-[#b45309]"><span className="sr-only">המקום שלך: </span>{below.rank}</span>
            <span className="min-w-0 flex-1 truncate">{below.name}</span>
            <span className="font-black tabular-nums">{show(below.score)}</span>
          </p>
        )}
        {join && <>
          <p className="pt-1 text-center text-[1rem]">התוצאה שלך: {show(join.own)}. נכנסים לתחרות כדי שתיספר</p>
          <SheetButton onClick={join.onJoin}>להיכנס לתחרות</SheetButton>
        </>}
        <SheetButton onClick={onClose}>חזרה</SheetButton>
      </div>
    </SignInSheet>
  );
};

export default TractorTableSheet;
