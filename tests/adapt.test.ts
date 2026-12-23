import { expect, it } from "vitest";
import { abilityOf, difficulty, suited } from "../src/core/adapt.ts";
import rawBank from "../src/data/bank.json";
import type { MekItem } from "../src/core/types.ts";

const bank = rawBank as MekItem[];
const tries = (right: boolean, count: number, level: number) => bank.filter((item) => item.level === level).slice(0, count).map((item) => ({ item, right }));
const mean = (items: MekItem[]) => items.reduce((sum, item) => sum + difficulty(item), 0) / items.length;

it("gives harder questions to someone who is right and easier ones to someone who is wrong", () => {
  const [good, new_, poor] = [abilityOf(tries(true, 15, 2)), abilityOf([]), abilityOf(tries(false, 15, 2))];
  expect(good).toBeGreaterThan(new_);
  expect(new_).toBeGreaterThan(poor);
  const [hard, middle, easy] = [good, new_, poor].map((ability) => mean(suited(bank, ability).slice(0, 10)));
  expect(hard).toBeGreaterThan(middle!);
  expect(middle).toBeGreaterThan(easy!);
});

it("lets the round under way be felt also after hundreds of answers", () => {
  const earlier = tries(true, 100, 2);
  expect(abilityOf(earlier, tries(false, 5, 1))).toBeLessThan(abilityOf(earlier) - 0.5);
});
