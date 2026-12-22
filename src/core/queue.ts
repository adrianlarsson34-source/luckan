import { comesBackSoon, type Deck } from "./memory.ts";

/**
 * The words in a queue that still need asking. Another tab may have finished some of them since the
 * queue was made, or used up the new words for today.
 */
export function stillWaiting(queue: readonly string[], deck: Deck, now: number, newLeft: number): string[] {
  let fresh = 0;
  return queue.filter((word) => (deck[word] ? comesBackSoon(deck[word], now) : ++fresh <= newLeft));
}
