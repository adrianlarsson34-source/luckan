import { rowBack } from "./days.ts";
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

/** What was chosen on a day. Answers saved before the question was kept with them are plain numbers. */
export type DailyAnswer = number | { id: string; option: number };

/**
 * The question to show on a day and what the visitor chose. A question that has been answered stays,
 * even if the bank has grown since then and the day would now get another one.
 */
export function dailyState(bank: readonly MekItem[], day: number, saved: DailyAnswer | undefined): { item: MekItem; chosen: number | null } {
  const answered = typeof saved === "object" ? bank.find(({ id }) => id === saved.id) : undefined;
  if (answered && typeof saved === "object" && saved.option in answered.options) return { item: answered, chosen: saved.option };
  return { item: dailyItem(bank, day), chosen: null };
}

/** Days in a row with an answer, up to today, or up to yesterday if today is still open. */
export function streak(days: Record<string, unknown>, today: number): number {
  const last = today in days ? today : today - 1;
  return rowBack((back) => last - back in days);
}
