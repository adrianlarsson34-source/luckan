/** The few facts about the word list that are needed before it has been fetched. Made in vite.config.ts. */
declare module "virtual:front" {
  import type { Card } from "../core/words.ts";
  export const total: number;
  export const fromExams: number;
  export const cards: Card[];
  /** Words from real exams that take turns, one a day. */
  export const daily: (Card & { exam: string; example: string })[];
}
