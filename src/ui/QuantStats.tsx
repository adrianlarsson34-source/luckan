import type { QuantId } from "../core/quant.ts";
import type { WordResults } from "../core/words.ts";
import { Bars } from "./Bars.tsx";
import { KIND } from "./kinds.ts";
import { QUANT_TASKS } from "./quantTasks.ts";

/** How the tasks in one quantitative part have gone, by what they are about and by difficulty, and how many are left. */
export default function QuantStats({ part, results }: { part: QuantId; results: WordResults }) {
  const items = QUANT_TASKS.map(({ quant }) => quant!.item).filter((item) => item.part === part);
  const seen = items.filter(({ id }) => results[id]);
  const row = (name: string, fits: (item: (typeof items)[number]) => boolean) => {
    const own = seen.filter(fits);
    return { name, right: own.filter(({ id }) => results[id]!.first).length, total: own.length };
  };
  const topics = [...new Set(seen.map(({ topic }) => topic))].map((name) => row(name, ({ topic }) => topic === name)).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "sv"));
  const left = items.length - seen.length;
  const { name, href } = KIND[part];
  return (
    <div className="split">
      <div className="paper by-topic">
        <h2>{name}: andel rätt</h2>
        <h3>{part === "dtk" ? "Efter sorts figur" : "Efter område"}</h3>
        {topics.length ? <Bars rows={topics} /> : <p>Här ser du vad du är bra på när du har svarat på några uppgifter.</p>}
        <h3>Efter svårighet</h3>
        <Bars rows={["Lätt", "Medel", "Svår"].map((level, i) => row(level, (item) => item.level === i + 1))} />
      </div>
      <div className="paper">
        <h2>{left ? `${left} ${left === 1 ? "uppgift" : "uppgifter"} kvar att göra` : "Du har gjort alla uppgifter"}</h2>
        <p>{seen.length} av {items.length} uppgifter gjorda.</p>
        <a className="main" href={href}>Öva {name}</a>
      </div>
    </div>
  );
}
