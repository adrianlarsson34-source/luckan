import { comesBackSoon, type Deck } from "./memory.ts";

/**
 * The words in a queue that still need asking. Another tab may have finished some of them since the
 * queue was made, or used up the new words for today.
 */
export function stillWaiting(queue: readonly string[], deck: Deck, now: number, newLeft: number): string[] {
  let fresh = 0;
  return queue.filter((word) => (deck[word] ? comesBackSoon(deck[word], now) : ++fresh <= newLeft));
}

/** Words in a lap. Small enough to finish while waiting for the bus. */
export const LAP = 5;

/** The button that starts a lap. */
export const lapName = (due: number) => (due > LAP ? `Börja med ${LAP}\u00a0ord` : `Repetera ${due} ord`);

/**
 * The queue after an answer. A word that comes back today goes in after a few others, but stays within
 * the lap, so that the lap can be finished.
 */
export function afterAnswer(queue: readonly string[], lap: readonly string[], comesBackAfter: number | null): string[] {
  const [word, ...rest] = queue;
  const here = rest.filter((other) => lap.includes(other));
  const others = rest.filter((other) => !lap.includes(other));
  return [...(comesBackAfter === null ? here : here.toSpliced(comesBackAfter, 0, word!)), ...others];
}
