/** Answers given per day. The key is the date where the visitor is, such as 2026-12-22. */
export type Days = Record<string, number>;

export const dayKey = (time: number) => new Date(time).toLocaleDateString("sv-SE");
const shift = (time: number, days: number) => {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12).getTime();
};

export const addAnswers = (days: Days, now: number, count = 1): Days => ({ ...days, [dayKey(now)]: (days[dayKey(now)] ?? 0) + count });

/** Adds days that are known from elsewhere, for visitors who practised before the days were counted. */
export function withTraces(days: Days, times: readonly number[]): Days {
  const all = { ...days };
  for (const time of times) all[dayKey(time)] ??= 1;
  return all;
}

/** Whole weeks from Monday to Sunday, the current one last. Days to come are null. */
export function calendar(days: Days, now: number, weeks: number): { day: string; count: number | null }[][] {
  const monday = -((new Date(now).getDay() + 6) % 7);
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: 7 }, (_, i) => {
      const at = monday + (week - weeks + 1) * 7 + i;
      const day = dayKey(shift(now, at));
      return { day, count: at > 0 ? null : (days[day] ?? 0) };
    }),
  );
}

/** Days in a row, up to today, or up to yesterday if today is still open. */
export function daysInRow(days: Days, now: number): number {
  let back = days[dayKey(now)] ? 0 : 1;
  let length = 0;
  while (days[dayKey(shift(now, -back))]) {
    length++;
    back++;
  }
  return length;
}
