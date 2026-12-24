import { dayKey, weekOf } from "../core/days.ts";
import { LAST_LAP, MEMORY_DAY } from "../core/memory.ts";
import { useExam } from "./ExamDay.tsx";

const RANGE = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" });
const noon = (day: string) => new Date(`${day}T12:00`).getTime();

interface Step { text: string; href: string }
interface Phase { name: string; why: string; steps: Step[] }

/** What to do in a week, from how many weeks there are left after it. Zero is the week of the exam. */
export function phaseOf(left: number, pace: number): Phase {
  const cards = { text: `Öva ${pace} nya ord om dagen`, href: "#ordkort" };
  if (left === 0) return {
    name: "Ta det lugnt", why: "Det mesta sitter redan. Nu gäller det att vara utvilad.",
    steps: [{ text: "Repetera bara ord du redan har övat på", href: "#ordkort" }, { text: "Läs igenom hur provdagen går till", href: "#provguide" }],
  };
  if (left * 7 <= LAST_LAP) return {
    name: "Hela prov", why: "Vänj dig vid tiden och gör klart det du missar.",
    steps: [{ text: "Gör två gamla provpass på tid", href: "#provpass" }, { text: "Gör om dina fel", href: "#fel" }, { text: "Repetera ord, men ta inga nya", href: "#ordkort" }],
  };
  if (left <= 7) return {
    name: "Öva på tid", why: "Nu ska det du kan också gå fort.",
    steps: [cards, { text: "Gör ett gammalt provpass", href: "#provpass" }, { text: "Gör två MEK-pass på tid", href: "#prov" }, { text: "Gör om dina fel", href: "#fel" }],
  };
  return {
    name: "Bygg grunden", why: "Ord tar längst tid att lära sig, så börja med dem.",
    steps: [cards, { text: "Öva på 20 MEK-uppgifter", href: "#trana" }, { text: "Läs två svenska texter", href: "#las" }, { text: "Läs två engelska texter", href: "#elf" }],
  };
}

const Steps = ({ steps }: { steps: Step[] }) => <ul>{steps.map(({ text, href }) => <li key={text}><a href={href}>{text}</a></li>)}</ul>;

/** The weeks that are left until the exam, and what to do in each. */
export function Plan({ pace }: { pace: number }) {
  const { day } = useExam();
  const now = Date.now();
  if (!day || day <= dayKey(now)) return null;
  const monday = (time: number) => noon(weekOf(time)[0]!);
  const [first, last] = [monday(now), monday(noon(day))];
  const count = Math.round((last - first) / (7 * MEMORY_DAY)) + 1;
  const phases = Array.from({ length: count }, (_, i) => ({ i, ...phaseOf(count - 1 - i, pace) }));
  /** Weeks after each other with the same things to do are written together. */
  const stretches = [...new Set(phases.map(({ name }) => name))].map((name) => {
    const own = phases.filter((phase) => phase.name === name);
    const from = first + own[0]!.i * 7 * MEMORY_DAY;
    const until = Math.min(noon(day), first + (own.at(-1)!.i * 7 + 6) * MEMORY_DAY);
    return { ...own[0]!, weeks: own.length, dates: RANGE.formatRange(from, until).replaceAll(".", "") };
  });
  const [current, ...coming] = stretches;
  return (
    <section className="week-plan">
      <h2 className="ready">Din plan fram till provet</h2>
      <div>
        <h3>Den här veckan: {current!.name.toLowerCase()}</h3>
        <p>{current!.why}</p>
        <Steps steps={current!.steps} />
        {current!.weeks > 1 && <p className="fine">Gör samma sak varje vecka, {current!.dates}.</p>}
      </div>
      {coming.length > 0 && (
        <details>
          <summary>Se veckorna därefter</summary>
          <ol>
            {coming.map(({ name, why, steps, weeks, dates }) => (
              <li key={name}>
                <h3>{name}</h3>
                <p>{dates}, {weeks} {weeks === 1 ? "vecka" : "veckor"}. {why}</p>
                <Steps steps={steps} />
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
