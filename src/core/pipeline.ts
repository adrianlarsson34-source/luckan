import { optionOrders } from "./exam.ts";
import { reviewerPrompt, writerPrompt } from "./prompts.ts";
import { shuffle, type Random } from "./random.ts";
import { LETTERS, type GapCount, type GenerationRequest, type MekItem } from "./types.ts";
import { validateDraft } from "./validate.ts";

export type Step = "write" | "check" | "review";

/** Sends one prompt to a language model and returns the JSON it answers with. */
export type AskModel = (step: "write" | "review", prompt: string) => Promise<unknown>;

export interface Rejection {
  text: string;
  reason: string;
}

export interface GenerationResult {
  accepted: MekItem[];
  rejected: Rejection[];
}

export const MAX_COUNT = 5;

export function cleanRequest(input: unknown): GenerationRequest | null {
  if (typeof input !== "object" || input === null) return null;
  const { topic, gaps, level, count } = input as Record<string, unknown>;
  if (typeof topic !== "string" || !topic.trim() || topic.length > 80) return null;
  if (gaps !== "mixed" && gaps !== 1 && gaps !== 2 && gaps !== 3) return null;
  if (level !== 1 && level !== 2 && level !== 3) return null;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > MAX_COUNT) return null;
  return { topic: topic.trim(), gaps, level, count };
}

const list = (value: unknown, key: string): unknown[] => {
  const found = typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : null;
  return Array.isArray(found) ? found : [];
};

/** Decides whether a blind review supports the answer key. Returns a reason if it does not. */
export function judgeReview(item: MekItem, order: readonly number[], review: unknown): string | null {
  if (typeof review !== "object" || review === null) return "Granskningen gick inte att läsa.";
  const { best, verdicts, language, problem } = review as Record<string, unknown>;
  const note = typeof problem === "string" ? problem.trim() : "";
  if (typeof verdicts !== "object" || verdicts === null) return "Granskningen gick inte att läsa.";

  const keyLetter = LETTERS[order.indexOf(item.answer)];
  if (best !== keyLetter) return note || "Granskaren kom fram till ett annat svar än facit.";
  const marks = verdicts as Record<string, unknown>;
  if (marks[keyLetter!] !== "passar") return note || "Rätt svar passar inte tillräckligt bra.";
  for (const letter of LETTERS) {
    if (letter === keyLetter) continue;
    if (marks[letter] === "passar") return note || "Fler än ett förslag går att försvara.";
    if (marks[letter] !== "fel" && marks[letter] !== "tveksamt") return "Granskningen är ofullständig.";
  }
  if (language !== true) return note || "Språket eller sakinnehållet höll inte.";
  return null;
}

/**
 * Write, check, review. The writer drafts questions with a key, code checks their form, and a
 * second call solves them without the key. Only questions with one defensible answer pass.
 */
export async function generateItems(
  request: GenerationRequest,
  ask: AskModel,
  options: { onStep?: (step: Step) => void; random?: Random; newId?: () => string } = {},
): Promise<GenerationResult> {
  const { onStep, random = Math.random, newId = () => `g-${crypto.randomUUID()}` } = options;
  const gaps =
    request.gaps === "mixed"
      ? shuffle<GapCount>([1, 2, 3, 1, 2], random).slice(0, request.count)
      : Array<GapCount>(request.count).fill(request.gaps);

  onStep?.("write");
  const drafts = list(await ask("write", writerPrompt(request, gaps)), "items").slice(0, request.count);

  onStep?.("check");
  const rejected: Rejection[] = [];
  const candidates: MekItem[] = [];
  for (const draft of drafts) {
    const result = validateDraft(draft, {
      id: newId(),
      topic: request.topic,
      level: request.level,
      gaps: request.gaps === "mixed" ? undefined : request.gaps,
    });
    if (result.ok) candidates.push(result.item);
    else {
      const text = (draft as { text?: unknown } | null)?.text;
      rejected.push({ text: typeof text === "string" ? text : "", reason: result.reason });
    }
  }
  if (!candidates.length) return { accepted: [], rejected };

  onStep?.("review");
  const orders = optionOrders(candidates, random);
  const reviews = list(await ask("review", reviewerPrompt(candidates, orders)), "reviews");
  const accepted: MekItem[] = [];
  candidates.forEach((item, i) => {
    const reason =
      reviews.length === candidates.length
        ? judgeReview(item, orders[i]!, reviews[i])
        : "Granskningen är ofullständig.";
    if (reason) rejected.push({ text: item.text, reason });
    else accepted.push(item);
  });
  return { accepted, rejected };
}
