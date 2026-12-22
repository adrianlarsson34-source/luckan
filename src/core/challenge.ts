import { EXAM_PATTERN, EXAM_SECONDS, gapCount, optionOrders } from "./exam.ts";
import { seeded, shuffle, type Random } from "./random.ts";
import type { MekItem } from "./types.ts";
import { newWordRound, type Word } from "./words.ts";

/**
 * A challenge between friends: ten words and then ten MEK questions, the same for everyone.
 * There is no server. The questions and the results so far are kept in the link itself.
 */
export const WORDS = 10;
export const QUESTIONS = WORDS + EXAM_PATTERN.length;
/** The times UHR recommends for ten words and ten MEK questions. */
export const PART_SECONDS = [3 * 60, EXAM_SECONDS] as const;
const MOST_PLAYERS = 8;
export const LONGEST_NAME = 20;

export interface Player {
  /** Empty when the player did not give one. */
  name: string;
  /** One per question, words first. */
  right: boolean[];
  seconds: number;
}

export interface Challenge {
  /** The questions as written in the link. Two challenges with the same key have the same questions. */
  key: string;
  words: Word[];
  items: MekItem[];
  players: Player[];
}

const VERSION = "1";
const WORD_WIDTH = 5;
const ITEM_WIDTH = 2;
const RIGHT_WIDTH = 4;
const TIME_WIDTH = 2;
const SUM_WIDTH = 3;

/** FNV-1a, a short hash that is the same in every browser. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (const letter of text) value = Math.imul(value ^ letter.codePointAt(0)!, 0x01000193) >>> 0;
  return value;
}
const short = (value: number, width: number) => (value % 36 ** width).toString(36).padStart(width, "0");
const pieces = (text: string, width: number) => text.match(new RegExp(`.{${width}}`, "g")) ?? [];

/** Names a word by its spelling, so that a link still works when words are added to the list. */
export const wordCode = (word: string) => short(hash(word), WORD_WIDTH);
const byCode = new WeakMap<readonly Word[], Map<string, Word>>();
/** The words by code. In a long list two words can share a code. The first one keeps it, so that old links stay the same. */
function codesOf(words: readonly Word[]): Map<string, Word> {
  let codes = byCode.get(words);
  if (!codes) {
    codes = new Map(words.toReversed().map((word) => [wordCode(word.word), word]));
    byCode.set(words, codes);
  }
  return codes;
}
export const itemCode = ({ id }: MekItem) => short(Number(id.slice(1)), ITEM_WIDTH);

/** Invisible characters and line breaks are left out, since the name is shown to other people. */
export const cleanName = (name: string) =>
  [...name.normalize("NFC").replace(/[\p{C}\p{Z}\s]+/gu, " ").trim()].slice(0, LONGEST_NAME).join("").trim();

function writeName(name: string): string {
  const bytes = new TextEncoder().encode(cleanName(name));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
function readName(text: string): string {
  const bytes = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
  return cleanName(new TextDecoder().decode(bytes));
}

const writePlayer = ({ name, right, seconds }: Player) =>
  short(right.reduce((bits, one) => bits * 2 + Number(one), 0), RIGHT_WIDTH) + short(Math.min(seconds, 36 ** TIME_WIDTH - 1), TIME_WIDTH) + writeName(name);

function readPlayer(text: string): Player {
  const bits = parseInt(text.slice(0, RIGHT_WIDTH), 36);
  return {
    right: Array.from({ length: QUESTIONS }, (_, i) => Math.floor(bits / 2 ** (QUESTIONS - 1 - i)) % 2 === 1),
    seconds: parseInt(text.slice(RIGHT_WIDTH, RIGHT_WIDTH + TIME_WIDTH), 36),
    name: readName(text.slice(RIGHT_WIDTH + TIME_WIDTH)),
  };
}

/** The last characters are a checksum, so that a link that was cut off is noticed. */
export function writeChallenge(key: string, players: readonly Player[]): string {
  const text = [VERSION + key, ...players.map(writePlayer)].join(".");
  return `${text}.${short(hash(text), SUM_WIDTH)}`;
}

export function readChallenge(code: string, words: readonly Word[], bank: readonly MekItem[]): Challenge | null {
  const end = code.lastIndexOf(".");
  const text = code.slice(0, end);
  if (end < 0 || short(hash(text), SUM_WIDTH) !== code.slice(end + 1) || !text.startsWith(VERSION)) return null;
  const [first, ...players] = text.split(".");
  try {
    const challenge = questionsOf(first!.slice(VERSION.length), words, bank);
    return challenge && { ...challenge, players: join([], players.map(readPlayer)) };
  } catch {
    return null;
  }
}

/** Finds the questions, or null if one of them no longer exists. */
export function questionsOf(key: string, words: readonly Word[], bank: readonly MekItem[]): Omit<Challenge, "players"> | null {
  const split = WORDS * WORD_WIDTH;
  const codes = codesOf(words);
  const asked = pieces(key.slice(0, split), WORD_WIDTH).flatMap((code) => codes.get(code) ?? []);
  const items = pieces(key.slice(split), ITEM_WIDTH).flatMap((code) => bank.find((item) => itemCode(item) === code) ?? []);
  return asked.length === WORDS && items.length === QUESTIONS - WORDS ? { key, words: asked, items } : null;
}

/** Picks questions the challenger has not seen, as far as they last. The MEK questions have as many gaps as in the exam. */
export function newKey(words: readonly Word[], bank: readonly MekItem[], seen: (id: string) => boolean, random: Random = Math.random): string {
  const freshFirst = <T>(list: readonly T[], id: (one: T) => string) =>
    shuffle(list, random).sort((a, b) => Number(seen(id(a))) - Number(seen(id(b))));
  const asked = freshFirst([...codesOf(words).values()].filter(({ retired }) => !retired), ({ word }) => word).slice(0, WORDS);
  const left = freshFirst(bank, ({ id }) => id);
  const items = EXAM_PATTERN.map((gaps) => left.splice(left.findIndex((item) => gapCount(item) === gaps), 1)[0]!);
  return asked.map(({ word }) => wordCode(word)).join("") + items.map(itemCode).join("");
}

/** The answers in the same order for everyone. */
export function answersOf({ key, words, items }: Omit<Challenge, "players">) {
  const random = seeded(hash(key));
  return { meanings: newWordRound(words, random).options, orders: optionOrders(items, random) };
}

/** Adds the results that are not already there. */
export function join(players: readonly Player[], more: readonly Player[]): Player[] {
  const all = new Map([...players, ...more].map((player) => [writePlayer(player), player]));
  return [...all.values()].slice(0, MOST_PLAYERS);
}

export const same = (a: Player, b: Player) => writePlayer(a) === writePlayer(b);
export const points = ({ right }: Player) => right.filter(Boolean).length;
/** Most correct answers first, and the faster one if they are equal. */
export const ranking = (players: readonly Player[]) => players.toSorted((a, b) => points(b) - points(a) || a.seconds - b.seconds);
