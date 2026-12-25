import type { DailyAnswer } from "./daily.ts";
import type { Days } from "./days.ts";
import { mergeHistory, type History } from "./history.ts";
import type { Deck } from "./memory.ts";
import type { WordResults } from "./words.ts";

/** What is kept on the server. A round that is under way stays in the browser. */
export const SYNCED = [
  "luckan.progress",
  "luckan.memory",
  "luckan.ordresults",
  "luckan.daily",
  "luckan.dagar",
  "luckan.tid",
  "luckan.kort",
  "luckan.utveckling",
  "luckan.duels",
  "luckan.filter",
  "luckan.extra",
  "luckan.part",
  "luckan.name",
  "luckan.provdag",
  "luckan.anmalan",
  "luckan.veckan",
  "luckan.kontofraga",
  "luckan.nya-per-dag",
  "luckan.mal",
  "luckan.dagsmal",
  "luckan.dolj-klocka",
  "luckan.helprov-resultat",
  "luckan.lasresultat",
  "luckan.engelska",
  "luckan.provpass",
  "luckan.kvant",
  "luckan.kvantpass-resultat",
] as const;
export type SyncedKey = (typeof SYNCED)[number];
export const isSynced = (key: string): key is SyncedKey => (SYNCED as readonly string[]).includes(key);

/** Longest text per key as it is sent, which is packed if it is long. */
export const LONGEST_VALUE = 1_500_000;
/** All that one visitor can have on the server. Someone who has learned every word needs about a tenth of it. */
export const LARGEST_BOX = 3_000_000;

const PACKED = "gz:";
/** Shorter texts are not worth packing. */
const WORTH_PACKING = 2_000;
const through = (bytes: Uint8Array<ArrayBuffer>, change: CompressionStream) => new Response(new Blob([bytes]).stream().pipeThrough(change)).arrayBuffer();

/** Makes a long text shorter. With all words learned the plan for them is most of a megabyte. */
export async function pack(text: string): Promise<string> {
  if (text.length < WORTH_PACKING || typeof CompressionStream === "undefined") return text;
  const bytes = new Uint8Array(await through(new TextEncoder().encode(text), new CompressionStream("gzip")));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return PACKED + btoa(binary);
}

/** The largest text that is worth opening. A small packed text can be made to grow until the memory is full. */
const LARGEST_TEXT = 20_000_000;

export async function unpack(value: string, largest = LARGEST_TEXT): Promise<string> {
  if (!value.startsWith(PACKED)) return value;
  const packed = Uint8Array.from(atob(value.slice(PACKED.length)), (letter) => letter.charCodeAt(0));
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (let size = 0; ;) {
    const { done, value: bytes } = await reader.read();
    if (done) return text + decoder.decode();
    size += bytes.length;
    if (size > largest) {
      await reader.cancel();
      throw new RangeError("The text is too long.");
    }
    text += decoder.decode(bytes, { stream: true });
  }
}

export interface Saved {
  /** Goes up by one each time the value is saved. */
  rev: number;
  value: string;
}

export interface SyncRequest {
  /** The box this browser last talked to. */
  box: string | null;
  /** Whether there is something to save, so that a new visitor should get a box. */
  create: boolean;
  /** The version of each value that this browser has. */
  known: Record<string, number>;
  /** Values that have changed here, with the version they were made from. */
  changed: Record<string, Saved>;
}

export interface SyncAnswer {
  /** Null for a visitor who has nothing saved. */
  box: string | null;
  /** The name to log in with, if there is one. */
  account: string | null;
  /** New version numbers of what was saved. */
  saved: Record<string, number>;
  /** What the server has that this browser has not seen. */
  newer: Record<string, Saved>;
}

type Answers = Record<string, { right: number; wrong: number }>;
interface ProgressLike {
  answers: Answers;
  exams: { at: number }[];
  mine: { id: string }[];
}

const union = <T>(ours: T[], theirs: T[], id: (one: T) => unknown) => [...new Map([...theirs, ...ours].map((one) => [id(one), one])).values()];

/**
 * Joins two versions of the same value, when someone has practised in two places at once.
 * Nothing that has been done in either place is lost.
 */
export function merge(key: SyncedKey, ours: unknown, theirs: unknown): unknown {
  switch (key) {
    case "luckan.progress": {
      const [a, b] = [ours as ProgressLike, theirs as ProgressLike];
      const answers = { ...b.answers };
      const tries = (one?: { right: number; wrong: number }) => (one ? one.right + one.wrong : 0);
      for (const [id, answer] of Object.entries(a.answers)) if (tries(answer) >= tries(answers[id])) answers[id] = answer;
      return { ...b, ...a, answers, exams: union(a.exams, b.exams, ({ at }) => at).sort((x, y) => x.at - y.at), mine: union(a.mine, b.mine, ({ id }) => id) };
    }
    case "luckan.memory": {
      const deck = { ...(theirs as Deck) };
      for (const [word, memory] of Object.entries(ours as Deck)) {
        const other = deck[word];
        if (!other || memory.last_review >= other.last_review) deck[word] = memory;
      }
      return deck;
    }
    case "luckan.ordresults":
    case "luckan.lasresultat":
    case "luckan.engelska":
    case "luckan.kvant":
      return { ...(theirs as WordResults), ...(ours as WordResults) };
    case "luckan.dagar":
    case "luckan.tid":
    case "luckan.kort": {
      const [a, b] = [ours as Days, theirs as Days];
      return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((day) => [day, Math.max(a[day] ?? 0, b[day] ?? 0)]));
    }
    case "luckan.utveckling":
      return mergeHistory(ours as History, theirs as History);
    case "luckan.daily":
      return { ...(ours as Record<string, DailyAnswer>), ...(theirs as Record<string, DailyAnswer>) };
    case "luckan.duels": {
      type Played = { key: string; at: number };
      return union(ours as Played[], theirs as Played[], (one) => one.key).sort((x, y) => x.at - y.at);
    }
    case "luckan.helprov-resultat":
    case "luckan.kvantpass-resultat":
      return union(ours as { at: number }[], theirs as { at: number }[], ({ at }) => at).sort((x, y) => x.at - y.at);
    case "luckan.provpass": {
      const results = { ...(theirs as Record<string, { at: number }>) };
      for (const [id, result] of Object.entries(ours as Record<string, { at: number }>)) if (result.at >= (results[id]?.at ?? 0)) results[id] = result;
      return results;
    }
    default:
      return ours;
  }
}
