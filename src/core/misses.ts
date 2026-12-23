import { shuffle, type Random } from "./random.ts";
import { PARTS, type Task } from "./reading.ts";

/** The place in the order of the exam. */
const place = ({ part }: Task) => PARTS.findIndex(({ id }) => id === part);

/** A round of missed questions, with as many as possible from each part. Questions to the same text come together. */
export function pickMissed(missed: readonly Task[], count: number, random: Random = Math.random): Task[] {
  const piles = PARTS.map(({ id }) => shuffle(missed.filter(({ part }) => part === id), random));
  const picked: Task[] = [];
  while (picked.length < count && piles.some((pile) => pile.length)) {
    for (const pile of piles) if (pile.length && picked.length < count) picked.push(pile.pop()!);
  }
  const text = (task: Task) => task.reading?.text.id ?? "";
  return picked.sort((a, b) => place(a) - place(b) || text(a).localeCompare(text(b)) || (a.reading?.number ?? 0) - (b.reading?.number ?? 0));
}
