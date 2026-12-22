import { useMemo, useState } from "react";
import { dailyItem, dayNumber, streak } from "../core/daily.ts";
import { seeded, shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import { Question } from "./Question.tsx";
import { useStored } from "./store.ts";

const ADDRESS = "https://adrianlarsson34-source.github.io/luckan/#dagens";
const days = (n: number) => (n === 1 ? "1 dag" : `${n} dagar`);

/** Whether today's question has been answered in this browser. */
export function dailyDone(): boolean {
  try {
    return dayNumber(new Date()) in JSON.parse(localStorage.getItem("luckan.daily") ?? "{}");
  } catch {
    return false;
  }
}

/** One question a day, the same for everyone. */
export function Daily({ bank, onAnswer, as: Title = "h1" }: {
  bank: MekItem[];
  onAnswer(item: MekItem, right: boolean): void;
  as?: "h1" | "h2";
}) {
  const [today] = useState(() => dayNumber(new Date()));
  const [answers, setAnswers] = useStored<Record<string, number>>("luckan.daily", {});
  const [shared, setShared] = useState("");
  const item = useMemo(() => dailyItem(bank, today), [bank, today]);
  const order = useMemo(() => shuffle(item.options.map((_, i) => i), seeded(today + 90)), [item, today]);
  const chosen = answers[today] ?? null;
  const right = chosen === item.answer;
  const row = streak(answers, today);

  const pick = (option: number) => {
    if (chosen !== null) return;
    setAnswers({ ...answers, [today]: option });
    onAnswer(item, option === item.answer);
  };

  const share = async () => {
    const text = `Dagens lucka nr ${today}: ${right ? "jag satte den" : "jag föll på den"}. ${days(row)} i rad. Klarar du den?`;
    try {
      if (navigator.share) return await navigator.share({ text, url: ADDRESS });
      await navigator.clipboard.writeText(`${text} ${ADDRESS}`);
      setShared("Kopierat. Klistra in det där du vill dela.");
    } catch (error) {
      if ((error as Error).name !== "AbortError") setShared(`Det gick inte att dela. Länken är ${ADDRESS}`);
    }
  };

  return (
    <div className="daily">
      <div className="heading">
        <div>
          <Title className="big">Dagens lucka</Title>
          <p className="lead">En ny uppgift varje dag, samma för alla.</p>
        </div>
        <p className="streak">
          <b>{row}</b> {row === 1 ? "dag" : "dagar"} i rad
        </p>
      </div>
      <div className="paper">
        <Question item={item} order={order} chosen={chosen} revealed={chosen !== null} pick={pick} />
        {chosen !== null && (
          <div className="after">
            <p><b>{right ? "Rätt ord sitter." : "Den föll."}</b> Nästa lucka kommer vid midnatt.</p>
            <button type="button" className="main" onClick={share}>Dela resultatet</button>
            <p role="status">{shared}</p>
          </div>
        )}
      </div>
    </div>
  );
}
