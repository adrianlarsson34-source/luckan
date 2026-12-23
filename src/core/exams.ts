import { daysTo } from "./memory.ts";
import { dayKey } from "./days.ts";

export interface Exam {
  day: string;
  /** The first and the last day to sign up. */
  opens: string;
  closes: string;
}

/** Set by UHR: https://www.studera.nu/hogskoleprov/anmalan/forbered/ (read 2026-12-22) */
export const EXAMS: readonly Exam[] = [
  { day: "2027-04-10", opens: "2027-01-07", closes: "2027-01-14" },
  { day: "2027-10-24", opens: "2027-08-17", closes: "2027-08-24" },
];

export const midnight = (day: string) => new Date(`${day}T00:00`).getTime();

/** How long before it opens a visitor hears about the sign-up. */
const EARLY = 21;

/** The exam to sign up for now or soon. Null the rest of the year, which is most of it. */
export function signUp(now: number): (Exam & { open: boolean; last: boolean }) | null {
  const today = dayKey(now);
  const exam = EXAMS.find(({ opens, closes }) => today <= closes && (today >= opens || daysTo(midnight(opens), now) <= EARLY));
  return exam ? { ...exam, open: today >= exam.opens, last: today === exam.closes } : null;
}

export const daysLeft = (exam: number, now: number) => {
  const days = daysTo(exam, now);
  return { days, text: days === 1 ? "dag till provet" : "dagar till provet" };
};
