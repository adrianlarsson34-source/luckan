import { daysTo } from "./memory.ts";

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

export const daysLeft = (exam: number, now: number) => {
  const days = daysTo(exam, now);
  return { days, text: days === 1 ? "dag till provet" : "dagar till provet" };
};
