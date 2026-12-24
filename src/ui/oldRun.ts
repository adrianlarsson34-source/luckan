export const OLD_RUN_KEY = "luckan.provpass-pagar";
export const OLD_RESULTS_KEY = "luckan.provpass";

/** A part of an old exam that is under way. */
export interface OldRun {
  /** The day of the exam and the number of the part, such as "2026-10-18/2". */
  id: string;
  startedAt: number;
  /** Zero without a clock. */
  seconds: number;
  /** One letter per question, and "-" where there is no answer. */
  picks: string;
  /** The study time of the day when it began. */
  before: number;
  /** The visitor has the English texts, so questions 31 to 40 are there too. */
  english?: boolean;
}
/** The latest result for each part. */
export type OldResults = Record<string, { picks: string; seconds: number; at: number; english?: boolean; /** Why each answer went wrong, one letter per question as in REASONS, and "-" where nothing is said. */ why?: string }>;

const arePicks = (picks: unknown) => typeof picks === "string" && /^[A-E-]{30,40}$/.test(picks);
export const isOldRun = (run: OldRun | null) =>
  run === null || (typeof run.id === "string" && arePicks(run.picks) && [run.startedAt, run.seconds, run.before].every((value) => typeof value === "number"));
export const isOldResults = (results: OldResults) =>
  typeof results === "object" && results !== null && Object.values(results).every((result) => arePicks(result?.picks) && [result.seconds, result.at].every((value) => typeof value === "number"));
