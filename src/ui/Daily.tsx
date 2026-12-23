import { useEffect, useMemo, useState } from "react";
import { dailyState, dayNumber, streak, type DailyAnswer } from "../core/daily.ts";
import { seeded, shuffle } from "../core/random.ts";
import type { MekItem } from "../core/types.ts";
import { slotOf } from "./motion.ts";
import { Question } from "./Question.tsx";
import { ADDRESS, share } from "./share.ts";
import { isDaily, load, useStored } from "./store.ts";

const days = (n: number) => (n === 1 ? "1 dag" : `${n} dagar`);

/** Whether today's question has been answered in this browser. */
export function dailyDone(): boolean {
  return dayNumber(new Date()) in load<Record<string, DailyAnswer>>("luckan.daily", {}, isDaily);
}

/** One question a day, the same for everyone. */
export function Daily({ bank, onAnswer, as: Title = "h1" }: {
  bank: MekItem[];
  onAnswer(item: MekItem, right: boolean): void;
  as?: "h1" | "h2";
}) {
  const [today] = useState(() => dayNumber(new Date()));
  const [answers, setAnswers] = useStored<Record<string, DailyAnswer>>("luckan.daily", {}, isDaily);
  const [shared, setShared] = useState("");
  const { item, chosen } = useMemo(() => dailyState(bank, today, answers[today]), [bank, today, answers]);
  const order = useMemo(() => shuffle(item.options.map((_, i) => i), seeded(today + 90)), [item, today]);
  const right = chosen === item.answer;
  const row = streak(answers, today);

  const pick = (option: number) => {
    if (chosen !== null) return;
    setAnswers((before) => ({ ...before, [today]: { id: item.id, option } }));
    onAnswer(item, option === item.answer);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const option = order[slotOf(event)];
      if (option !== undefined) pick(option);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const tell = async () => {
    const text = `Dagens lucka nr ${today}: ${right ? "jag satte den" : "jag föll på den"}. ${days(row)} i rad. Klarar du den?`;
    setShared(await share(text, `${ADDRESS}#dagens`));
  };

  return (
    <div className="daily">
      <div className="heading">
        <div className="titled">
          <Title className="big">Dagens lucka</Title>
          <p className="lead">En ny uppgift varje dag, samma för alla.</p>
        </div>
        {row > 0 && (
          <p className="streak">
            <b>{row}</b> {row === 1 ? "dag" : "dagar"} i rad
          </p>
        )}
      </div>
      <div className="paper">
        <Question item={item} order={order} chosen={chosen} revealed={chosen !== null} pick={pick} />
        {chosen !== null && (
          <div className="after">
            <p><b>{right ? "Rätt ord sitter." : "Den föll."}</b> Nästa lucka kommer vid midnatt.</p>
            <div className="go"><button type="button" className="main" onClick={tell}>Dela resultatet</button><a className="quiet" href="#verbal/i-dag">Vad är kvar i dag?</a></div>
            <p role="status">{shared} {shared.endsWith(":") && `${ADDRESS}#dagens`}</p>
          </div>
        )}
      </div>
    </div>
  );
}
