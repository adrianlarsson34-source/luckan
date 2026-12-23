/** Answers given per day. The key is the date where the visitor is, such as 2026-12-22. */
export type Days = Record<string, number>;

export const dayKey = (time: number) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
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

/** Time was not measured before this day, so older days are estimates. */
export const TIMED_SINCE = "2026-12-23";
/** A longer pause than this between two traces is not counted. */
const PAUSE = 3 * 60_000;
/** Seconds for a trace that stands alone, about what a word card takes. */
const ALONE = 10;

/**
 * Seconds practised per day before the time was measured, from traces of when the visitor answered: the moment, and the seconds it
 * had taken if they are known. Each word only remembers its first and latest answer, so the estimate is rather too low than too high.
 */
export function estimatedTime(traces: readonly { at: number; seconds?: number }[]): Days {
  const days: Days = {};
  let end = 0;
  const spans = traces.map(({ at, seconds = ALONE }) => ({ at, from: at - seconds * 1000 })).sort((a, b) => a.at - b.at);
  for (const { at, from } of spans) {
    const start = at - end < PAUSE || from < end ? end : from;
    const day = dayKey(at);
    if (day < TIMED_SINCE) days[day] = (days[day] ?? 0) + (at - start) / 1000;
    end = at;
  }
  return Object.fromEntries(Object.entries(days).map(([day, seconds]) => [day, Math.round(seconds)]));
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

/** The days of a week from Monday, up to today. `back` counts weeks from the current one, so 1 is the week before. */
export function weekOf(now: number, back = 0): string[] {
  const since = (new Date(now).getDay() + 6) % 7;
  return Array.from({ length: back ? 7 : since + 1 }, (_, i) => dayKey(shift(now, i - since - 7 * back)));
}

/** A short look at a page without an answer is not a day of practice. */
export const practisedTime = (seconds: Days, active: Days): Days => Object.fromEntries(Object.entries(seconds).filter(([day, spent]) => spent >= 60 || active[day]));

/** The numbers for some days together. */
export const sumOf = (days: Days, some: readonly string[]) => some.reduce((sum, day) => sum + (days[day] ?? 0), 0);

/** Seconds as "2 tim 5 min". A started minute counts, so that nobody who has practised sees a zero. */
export function duration(seconds: number): [number, "tim" | "min"][] {
  const minutes = seconds < 60 ? Math.ceil(seconds / 60) : Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return [...(hours ? [[hours, "tim"] as [number, "tim"]] : []), ...(minutes % 60 || !hours ? [[minutes % 60, "min"] as [number, "min"]] : [])];
}
export const durationText = (seconds: number) => duration(seconds).flat().join(" ");
/** The same as "2:05", for small places. */
export function durationShort(seconds: number): string {
  const minutes = seconds < 60 ? Math.ceil(seconds / 60) : Math.floor(seconds / 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

/** One missed day in a week does not break a row. */
const WEEK = 7;

/**
 * How many days with practice there are in a row, counted back from a day. `has` tells whether there was any practice so many days before it.
 * A single missed day is a day of rest: it is not counted, but the row goes on, at most once in seven days.
 */
export function rowBack(has: (back: number) => boolean): number {
  let length = 0;
  let rested = -WEEK;
  for (let back = 0; ; back++) {
    if (has(back)) length++;
    else if (back - rested >= WEEK && has(back + 1)) rested = back;
    else return length;
  }
}

/** Days in a row, up to today, or up to yesterday if today is still open. */
export function daysInRow(days: Days, now: number): number {
  const open = days[dayKey(now)] ? 0 : 1;
  return rowBack((back) => Boolean(days[dayKey(shift(now, -back - open))]));
}
