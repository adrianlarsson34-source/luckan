import { rowBack, type Days } from "./days.ts";

export interface Milestones {
  name: string;
  /** What one step counts, in one and many. */
  unit: readonly [one: string, many: string];
  value: number;
  steps: readonly number[];
}

/** The longest row of days with practice, also when it has been broken since. */
export function longestRow(days: Days): number {
  const numbers = Object.keys(days).filter((key) => days[key]).map((day) => {
    const [year, month, date] = day.split("-").map(Number) as [number, number, number];
    return Date.UTC(year, month - 1, date) / 86_400_000;
  });
  const practised = new Set(numbers);
  return Math.max(0, ...numbers.filter((at) => !practised.has(at + 1)).map((at) => rowBack((back) => practised.has(at - back))));
}

export function milestones({ row, seconds, answers, known }: { row: number; seconds: number; answers: number; known: number }): Milestones[] {
  return [
    { name: "Dagar i rad", unit: ["dag", "dagar"], value: row, steps: [3, 7, 14, 30, 60] },
    { name: "Timmar", unit: ["timme", "timmar"], value: seconds / 3600, steps: [1, 5, 10, 25, 50] },
    { name: "Svar", unit: ["svar", "svar"], value: answers, steps: [100, 500, 1000, 2500, 5000] },
    { name: "Ord du kan", unit: ["ord", "ord"], value: known, steps: [10, 50, 100, 500, 1000] },
  ];
}

/** The next step and how far it is, or null when all have been reached. */
export function nextStep({ value, steps }: Milestones) {
  const at = steps.findIndex((step) => value < step);
  if (at < 0) return null;
  const from = steps[at - 1] ?? 0;
  return { at, step: steps[at]!, left: steps[at]! - value, share: (value - from) / (steps[at]! - from) };
}
