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

/** Every day of a month in order. `offset` counts months from the current one, so -1 is the month before. Days to come are null. */
export function monthOf(days: Days, now: number, offset: number) {
  const today = new Date(now);
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1, 12);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return {
    first: first.getTime(),
    /** Empty places before the first day, in weeks that start on Monday. */
    before: (first.getDay() + 6) % 7,
    days: Array.from({ length }, (_, i) => {
      const day = dayKey(shift(first.getTime(), i));
      return { day, count: day > dayKey(now) ? null : (days[day] ?? 0) };
    }),
  };
}

/** Months from the current one to the one that holds a day, such as "2027-04-10". Earlier months are negative. */
export function monthsTo(day: string, now: number): number {
  const [year, month] = day.split("-").map(Number) as [number, number];
  const today = new Date(now);
  return (year - today.getFullYear()) * 12 + month - 1 - today.getMonth();
}

/** Answers from Monday up to now. */
export function thisWeek(days: Days, now: number): number {
  const since = (new Date(now).getDay() + 6) % 7;
  return Array.from({ length: since + 1 }, (_, back) => days[dayKey(shift(now, -back))] ?? 0).reduce((sum, count) => sum + count, 0);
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
