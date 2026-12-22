import { gapCount } from "../core/exam.ts";
import type { MekItem } from "../core/types.ts";
import { knownCount, type Deck } from "../core/cards.ts";
import { decimal, estimate, VERBAL } from "../core/scale.ts";
import { range, Scale } from "./Scale.tsx";
import { firstTries, useStored, type Progress } from "./store.ts";

/** Fewer answers than this say too little to be turned into a score. */
export const ENOUGH = 10;

const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);

export function Stats({ progress, items, wordCount, practise, reset }: {
  progress: Progress;
  items: MekItem[];
  wordCount: number;
  practise(items: MekItem[]): void;
  reset(): void;
}) {
  const seen = items.filter((item) => progress.answers[item.id]);
  const missed = seen.filter((item) => !progress.answers[item.id]!.last);
  const [deck] = useStored<Deck>("luckan.words", {});
  const tries = firstTries(progress);
  const guess = estimate(tries.right, tries.total || 1);
  const words = missed.flatMap((item) => item.glossary);
  const groups = [
    ...[1, 2, 3].map((n) => ({ name: ["En lucka", "Två luckor", "Tre luckor"][n - 1]!, list: seen.filter((item) => gapCount(item) === n) })),
    ...[1, 2, 3].map((n) => ({ name: ["Lätta", "Medelsvåra", "Svåra"][n - 1]!, list: seen.filter((item) => item.level === n) })),
  ].map(({ name, list }) => ({
    name,
    right: list.reduce((sum, item) => sum + progress.answers[item.id]!.right, 0),
    total: list.reduce((sum, item) => sum + progress.answers[item.id]!.right + progress.answers[item.id]!.wrong, 0),
  }));

  if (!seen.length) {
    return (
      <section className="page">
        <h1>Din statistik</h1>
        <p className="lead">Här ser du hur det går, vilka ord du behöver öva på och resultaten från dina provpass. Svara på en första uppgift så börjar det fyllas på.</p>
        <a className="main" href="#mek">Öva MEK</a>
        <Scale />
      </section>
    );
  }
  return (
    <section className="page">
      <h1>Din statistik</h1>
      <div className="level">
        {tries.total >= ENOUGH ? (
          <>
            <strong><small>ca </small>{decimal(guess.score)}</strong>
            <p>
              <b>Din nivå i normerad poäng.</b> Du hade rätt på {tries.right} av {tries.total} uppgifter första gången du såg dem. Lika bra på hela verbala delen {VERBAL.name} hade gett ungefär {decimal(guess.score)}. Spannet är {range(guess)} och krymper ju fler uppgifter du gör.
            </p>
          </>
        ) : (
          <p><b>Svara på {ENOUGH - tries.total} uppgifter till</b> så visas din nivå i normerad poäng här.</p>
        )}
      </div>
      <div className="split">
        <div className="paper">
          <h2>Andel rätt</h2>
          {groups.map((group) => (
            <div className="bar" key={group.name}>
              <span>{group.name}</span>
              <i><b style={{ width: `${percent(group.right, group.total)}%` }} /></i>
              <span>{group.total ? `${group.right} av ${group.total}` : "Ej provat"}</span>
            </div>
          ))}
        </div>
        <div className="paper">
          <h2>Ord</h2>
          <p><b>{knownCount(deck)} av {wordCount} ord sitter.</b> {Object.keys(deck).length ? "Ett ord sitter när du har kunnat det tre gånger, med några dagars mellanrum." : "Du har inte övat med ordkorten än."} <a href="#ord">Öva ord</a></p>
          <h2>Provpass</h2>
          {progress.exams.length ? (
            <ul className="exams">
              {progress.exams.slice(-8).reverse().map((exam) => (
                <li key={exam.at}>
                  <span>Provpass {exam.exam}, {new Date(exam.at).toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}</span>
                  <strong>{exam.score} av 10</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p>Du har inte gjort något provpass än. <a href="#prov">Välj ett</a>.</p>
          )}
        </div>
      </div>
      <Scale />
      {missed.length > 0 && (
        <>
          <div className="heading">
            <h2>Ord från uppgifter du missade</h2>
            <button type="button" className="main" onClick={() => practise(missed)}>Gör om {missed.length} missade</button>
          </div>
          <dl className="glossary wide">
            {words.map((entry, i) => (
              <div key={i}><dt>{entry.word}</dt><dd>{entry.meaning}</dd></div>
            ))}
          </dl>
        </>
      )}
      <p><button type="button" className="quiet" onClick={reset}>Nollställ statistiken</button></p>
    </section>
  );
}
