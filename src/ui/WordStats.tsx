import { dueWords, forecast, hardest, remembered, type Deck } from "../core/memory.ts";
import type { Word } from "../core/words.ts";
import { useExam } from "./ExamDay.tsx";

const number = (value: number) => value.toLocaleString("sv-SE");
const MONTH = 30 * 86_400_000;

/** What the repetitions say that is not shown beside the cards: how much is remembered, what is hard, and what is coming. */
export function WordStats({ deck, words }: { deck: Deck; words: readonly Word[] }) {
  const now = Date.now();
  const { time } = useExam();
  const seen = Object.keys(deck).length;
  const coming = forecast(deck, now);
  const most = Math.max(1, ...coming);
  const day = (i: number) => (i === 0 ? "I dag" : new Date(now + i * 86400000).toLocaleDateString("sv-SE", { weekday: "short" }));
  const due = dueWords(deck, now).length;
  const bySpelling = new Map(words.map((word) => [word.word, word]));
  const hard = hardest(deck, 10).flatMap((word) => bySpelling.get(word) ?? []);
  const fromExams = words.filter(({ exam }) => exam);
  const practised = fromExams.filter(({ word }) => deck[word]).length;
  if (!seen) return <p className="lead">När du har övat på några ord ser du här hur många du minns, vilka som är svårast och vad som väntar. <a href="#ordkort">Börja öva ord</a></p>;
  const today = remembered(deck, now);
  const later = remembered(deck, time ?? now + MONTH);
  const row = (name: string, count: number, whole: number) => (
    <div className="bar"><span>{name}</span><i><b style={{ width: `${(100 * count) / whole}%` }} /></i><span>{number(count)} av {number(whole)}</span></div>
  );
  return (
    <>
      <div className="split">
        <div className="paper">
          <h2>Så många ord minns du</h2>
          {row("I dag", today, seen)}
          {row(time ? "Provdagen" : "Om en månad", later, seen)}
          <p>Av de {number(seen)} ord du har övat på. Den andra stapeln visar hur det går om du slutar repetera nu. Båda är uppskattningar. Vi räknar ut dem på samma sätt som när vi väljer vilken dag ett ord ska komma tillbaka. Talet kan vara lägre än ”Kan” på kartan, eftersom man hinner glömma en del ord innan det är dags att repetera dem.</p>
        </div>
        <div className="paper">
          <h2>Ord från riktiga prov</h2>
          {row("Övade", practised, fromExams.length)}
          <p>{practised === fromExams.length ? "Du har övat på alla." : `${number(fromExams.length - practised)} är kvar. När du tar nya ord kommer de före alla andra.`}</p>
        </div>
        <div className="paper">
          <h2>Ord att repetera de närmaste dagarna</h2>
          <ol className="week">
            {coming.map((count, i) => (
              <li key={i}><b>{count}</b><i style={{ height: `${(count / most) * 84}px` }} /><span>{day(i)}</span></li>
            ))}
          </ol>
          <a className="main" href="#ordkort">{due ? `Repetera ${number(due)} ord nu` : "Lär dig nya ord"}</a>
        </div>
      </div>
      {hard.length > 0 && (
        <>
          <h2>Dina svåraste ord</h2>
          <dl className="glossary wide">
            {hard.map(({ word, meaning }) => <div key={word}><dt>{word}</dt><dd>{meaning}</dd></div>)}
          </dl>
        </>
      )}
      <p>Kartan över alla ord och ditt mål finns under <a href="#ordkort">Repetera ord</a>.</p>
    </>
  );
}
