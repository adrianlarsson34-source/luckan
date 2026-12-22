/** The date in Sweden, such as 2026-12-22. */
export const swedishDay = (time: number) => new Date(time).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

/** The Monday of the week and the month that a day belongs to. */
export function periodsOf(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return { week: date.toISOString().slice(0, 10), month: day.slice(0, 7) };
}

/** What is remembered about when a visitor has practised. */
export interface Visits {
  /** The latest day, or null before the first. */
  day: string | null;
  /** The latest week and month in which they were counted as someone who came back. */
  backWeek?: string;
  backMonth?: string;
}

/** What to add to the numbers. It says nothing about who it was. */
export interface Visit {
  day: string;
  isNew: boolean;
  /** First practice of the week or the month. */
  week: boolean;
  month: boolean;
  /** Counted once per week and month for someone who has also practised on an earlier day. */
  weekBack: boolean;
  monthBack: boolean;
}

/** Null if the visitor has already been counted today. */
export function countVisit(before: Visits, day: string): { after: Visits; visit: Visit } | null {
  if (before.day === day) return null;
  const now = periodsOf(day);
  const last = before.day ? periodsOf(before.day) : null;
  const isBack = last !== null;
  return {
    after: { day, ...(isBack && { backWeek: now.week, backMonth: now.month }) },
    visit: {
      day,
      isNew: !isBack,
      week: last?.week !== now.week,
      month: last?.month !== now.month,
      weekBack: isBack && before.backWeek !== now.week,
      monthBack: isBack && before.backMonth !== now.month,
    },
  };
}
