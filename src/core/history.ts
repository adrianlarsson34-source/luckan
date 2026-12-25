/** How many questions of a kind have been answered for the first time, and how many of them right. */
type Count = [right: number, total: number];
export const VERBAL_KINDS = ["ord", "las", "mek", "elf"] as const;
export const QUANT_KINDS = ["xyz", "kva", "nog", "dtk"] as const;
export const KINDS = [...VERBAL_KINDS, ...QUANT_KINDS] as const;
export type Kind = (typeof KINDS)[number];
/** The quantitative ones are missing in what was saved before 25 December 2026. */
export type Counts = Record<(typeof VERBAL_KINDS)[number], Count> & Partial<Record<Kind, Count>>;

/** The counts as they stood at the end of each day with new answers. What was there before the first day is under BEFORE. */
export type History = Record<string, Counts>;
export const BEFORE = "0000-00-00";

const NONE: Count = [0, 0];
export const countOf = (counts: Counts | undefined, kind: Kind) => counts?.[kind] ?? NONE;
const total = (counts: Counts) => KINDS.reduce((sum, kind) => sum + countOf(counts, kind)[1], 0);
const same = (a: Counts, b: Counts) => KINDS.every((kind) => countOf(a, kind).every((value, i) => value === countOf(b, kind)[i]));
/** The counts at the end of a day, whenever they last changed. */
export const standing = (history: History, until = "9999") => {
  const day = Object.keys(history).filter((key) => key <= until).sort().at(-1);
  return day === undefined ? undefined : history[day];
};

/** Takes down how things stand today. The same history if nothing has changed. */
export function keepToday(history: History, today: string, counts: Counts, /** Whether these were there when the page was opened. */ old: boolean): History {
  const last = standing(history);
  if (last ? same(last, counts) : !total(counts)) return history;
  return { ...history, [!last && old ? BEFORE : today]: counts };
}

/** What was answered during some days in a row, from the first to the last. Null if statistics were cleared in between. */
export function during(history: History, days: readonly string[], kinds: readonly Kind[] = KINDS): { right: number; total: number } | null {
  const dayBefore = Object.keys(history).filter((key) => key < days[0]!).sort().at(-1) ?? "";
  const before = history[dayBefore];
  const after = standing(history, days.at(-1)!);
  const change = kinds.map((kind) => [0, 1].map((i) => countOf(after, kind)[i as 0 | 1] - countOf(before, kind)[i as 0 | 1]) as Count);
  if (change.some(([right, all]) => right < 0 || all < 0)) return null;
  return { right: change.reduce((sum, [right]) => sum + right, 0), total: change.reduce((sum, [, all]) => sum + all, 0) };
}

/** Joins what two devices have taken down. The one with more answers has seen the most. */
export const mergeHistory = (ours: History, theirs: History): History =>
  Object.fromEntries([...new Set([...Object.keys(theirs), ...Object.keys(ours)])].map((day) => {
    const [a, b] = [ours[day], theirs[day]];
    if (!a || !b) return [day, (a ?? b)!];
    return [day, Object.fromEntries(KINDS.filter((kind) => a[kind] || b[kind]).map((kind) => [kind, countOf(a, kind)[1] >= countOf(b, kind)[1] ? countOf(a, kind) : countOf(b, kind)])) as Counts];
  }));

const isCount = (count: unknown) => Array.isArray(count) && count.length === 2 && count.every((value) => typeof value === "number");
export const isHistory = (history: History) =>
  typeof history === "object" && history !== null && Object.values(history).every((counts) => counts && KINDS.every((kind) => isCount(counts[kind]) || (counts[kind] === undefined && (QUANT_KINDS as readonly string[]).includes(kind))));
