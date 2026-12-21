export const GAP = "____";
export const LETTERS = ["A", "B", "C", "D"] as const;

export type Level = 1 | 2 | 3;
export type GapCount = 1 | 2 | 3;

export interface Option {
  /** One entry per gap, in the order the gaps appear in the text. */
  words: string[];
  /** Why this option is right or wrong. */
  why: string;
}

export interface MekItem {
  id: string;
  topic: string;
  level: Level;
  /** The passage, with each gap written as four underscores. */
  text: string;
  options: Option[];
  /** Index of the correct option. */
  answer: number;
  glossary: { word: string; meaning: string }[];
  source: "bank" | "generated";
}

export interface GenerationRequest {
  topic: string;
  gaps: GapCount | "mixed";
  level: Level;
  count: number;
}
