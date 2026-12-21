import { seeded, shuffle } from "./random.ts";
import type { MekItem } from "./types.ts";

const DAY = 24 * 60 * 60 * 1000;
const FIRST_DAY = Date.UTC(2026, 11, 21) / DAY;

/** 1 on the first day, counted in the visitor's own time zone. */
export const dayNumber = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY - FIRST_DAY + 1;

/** The same question for everyone. No question comes back until all have been used. */
export function dailyItem(bank: readonly MekItem[], day: number): MekItem {
  const index = Math.max(0, day - 1);
  const round = Math.floor(index / bank.length);
  return shuffle(bank, seeded(7001 + round))[index % bank.length]!;
}

/** Days in a row with an answer, up to today, or up to yesterday if today is still open. */
export function streak(days: Record<string, unknown>, today: number): number {
  let day = today in days ? today : today - 1;
  let length = 0;
  while (day in days) {
    length++;
    day--;
  }
  return length;
}
