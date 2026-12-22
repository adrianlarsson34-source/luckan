/**
 * Compares ways to space the words before the exam, for a visitor who practises every day.
 * Whether a word is remembered is drawn from the same model of forgetting that plans the
 * repetitions, so the comparison favours FSRS and says nothing about how good the model is.
 *
 *   npx tsx scripts/simulate-repetition.ts [days] [words]
 */
import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import { seeded } from "../src/core/random.ts";
import { beforeExam, newPerDay } from "../src/core/memory.ts";

const DAYS = Number(process.argv[2] ?? 109);
const WORDS = Number(process.argv[3] ?? 533);
const DAY = 86_400_000;
const start = Date.UTC(2026, 11, 22, 12);
const exam = start - DAY / 2 + DAYS * DAY;
/** The model itself, without learning steps so that a day holds one repetition per word. */
const truth = fsrs({ request_retention: 0.9, maximum_interval: 365, enable_fuzz: false, enable_short_term: false });

type Plan = (card: Card, word: string, now: number, streak: number) => number;
const spaced = (retention: number, exact: boolean): Plan => {
  const model = fsrs({ request_retention: retention, maximum_interval: 365, enable_fuzz: false });
  return (card, word, now) => {
    const due = now + Math.max(1, model.next_interval(card.stability, 0)) * DAY;
    return exact ? beforeExam(due, word, now, exam) : due;
  };
};
const fixed = (steps: number[]): Plan => (_card, _word, now, streak) => now + steps[Math.min(streak, steps.length - 1)]! * DAY;

const plans: Record<string, Plan> = {
  "1, 3, 7, 14 dagar, sedan var 14:e": fixed([1, 3, 7, 14]),
  "1, 3, 7, 14, 30 dagar, sedan var 30:e": fixed([1, 3, 7, 14, 30]),
  "varje dag": fixed([1]),
  "FSRS 80 %": spaced(0.8, false),
  "FSRS 90 %": spaced(0.9, false),
  "FSRS 95 %": spaced(0.95, false),
  "FSRS 90 % + sista varv före provet": spaced(0.9, true),
};

for (const [name, plan] of Object.entries(plans)) {
  const random = seeded(7);
  const deck = new Map<string, { card: Card; due: number; streak: number }>();
  const load: number[] = [];
  for (let day = 0; day < DAYS; day++) {
    const now = start + day * DAY;
    const fresh = Math.min(WORDS - deck.size, newPerDay(WORDS - deck.size, now, exam));
    const due = [...deck].filter(([, { due }]) => due <= now + DAY / 2);
    load.push(due.length + fresh);
    for (const [word, entry] of due) {
      const recalled = random() < truth.get_retrievability(entry.card, new Date(now), false);
      entry.card = truth.next(entry.card, new Date(now), recalled ? Rating.Good : Rating.Again).card;
      entry.streak = recalled ? entry.streak + 1 : 0;
      entry.due = plan(entry.card, word, now, entry.streak);
    }
    for (let i = 0; i < fresh; i++) {
      const word = `ord${deck.size}`;
      // Some words are easier than others from the start.
      const roll = random();
      const card = truth.next(createEmptyCard(new Date(now)), new Date(now), roll < 0.45 ? Rating.Again : roll < 0.65 ? Rating.Hard : roll < 0.95 ? Rating.Good : Rating.Easy).card;
      deck.set(word, { card, due: plan(card, word, now, 0), streak: 0 });
    }
  }
  const known = [...deck.values()].reduce((sum, { card }) => sum + truth.get_retrievability(card, new Date(exam + DAY / 3), false), 0);
  const total = load.reduce((sum, n) => sum + n, 0);
  console.log(`${name.padEnd(40)} minns ${Math.round(known)} av ${WORDS} på provdagen (${Math.round((100 * known) / WORDS)} %), ${total} kort, ${Math.round(total / DAYS)} per dag, mest ${Math.max(...load)}`);
}
