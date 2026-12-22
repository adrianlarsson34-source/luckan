import { countStatuses, statusOf, strength, type Deck, type Status } from "../core/memory.ts";
import type { Card } from "../core/words.ts";

export const STATUS_NAMES: Record<Status, string> = { new: "Nya", learning: "Övar", known: "Kan", learned: "Sitter" };
const STATUSES: Status[] = ["new", "learning", "known", "learned"];

/** One small gap per word. It fills as the word is remembered better, and turns yellow once it is learned. */
export function Wall({ deck, words, latest }: { deck: Deck; words: readonly Card[]; latest?: string }) {
  const count = countStatuses(words, deck);
  const seen = words.filter(({ word }) => deck[word]).sort((a, b) => deck[a.word]!.added - deck[b.word]!.added);
  const order = [...seen, ...words.filter(({ word }) => !deck[word])];
  return (
    <section className="wall">
      <h2>Dina {words.length} ord</h2>
      <dl>
        {STATUSES.map((status) => (
          <div key={status} className={status}><dt>{status === "new" ? "Nya kvar" : STATUS_NAMES[status]}</dt><dd>{count[status]}</dd></div>
        ))}
      </dl>
      <div className="gaps" aria-hidden="true">
        {order.map(({ word }) => {
          const status = statusOf(deck[word]);
          return (
            <i key={word === latest ? `${word} ${deck[word]?.reps}` : word} className={word === latest ? `${status} latest` : status} title={status === "new" ? undefined : `${word}: ${STATUS_NAMES[status]}`}>
              <b style={{ height: `${strength(deck[word]) * 100}%` }} />
            </i>
          );
        })}
      </div>
      <p>Varje lucka är ett ord. Den fylls när du minns ordet flera gånger med längre och längre mellanrum, och blir gul när det sitter i minst tre veckor. Allt sparas i den här webbläsaren. <a href="#om">Så fungerar repetitionen</a></p>
    </section>
  );
}
