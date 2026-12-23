import { gapCount } from "./exam.ts";
import type { MekItem } from "./types.ts";

/** The choice in the filter for questions that follow how well it goes. The others are 0 for mixed and 1 to 3 for a level. */
export const ADAPTED = 4;

interface Try { item: MekItem; right: boolean }

/** How hard a question is, from our own judgement of its level and the number of gaps. Zero is in the middle. */
export const difficulty = (item: MekItem) => (item.level - 2) * 1.2 + (gapCount(item) - 2) * 0.4;

/** Four options, so even a guess is right one time in four. */
export const chance = (ability: number, item: MekItem) => 0.25 + 0.75 / (1 + Math.exp(difficulty(item) - ability));

/** The questions should be right about this often: hard enough to learn from, easy enough to go on. */
const TARGET = 0.7;
/** All earlier answers together count as at most this many, so that the round under way is felt. */
const MOST_EARLIER = 12;
const ABILITIES = Array.from({ length: 61 }, (_, i) => (i - 30) / 10);

/** The ability that explains the answers best. Someone without answers is taken to be in the middle. */
export function abilityOf(earlier: readonly Try[], round: readonly Try[] = []): number {
  const weight = Math.min(1, MOST_EARLIER / Math.max(1, earlier.length));
  const fit = (ability: number, tries: readonly Try[]) =>
    tries.reduce((sum, { item, right }) => sum + Math.log(right ? chance(ability, item) : 1 - chance(ability, item)), 0);
  const scores = ABILITIES.map((ability) => fit(ability, earlier) * weight + fit(ability, round) - ability ** 2 / 4);
  return ABILITIES[scores.indexOf(Math.max(...scores))]!;
}

/** The questions that suit the ability best, with the order among equally good ones kept. */
export const suited = (items: readonly MekItem[], ability: number): MekItem[] =>
  items.toSorted((a, b) => Math.abs(chance(ability, a) - TARGET) - Math.abs(chance(ability, b) - TARGET));
