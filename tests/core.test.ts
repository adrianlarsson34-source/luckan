import { describe, expect, it } from "vitest";
import { buildExams, EXAM_PATTERN, gapCount, optionOrders } from "../src/core/exam.ts";
import { cleanRequest, generateItems, judgeReview, type AskModel } from "../src/core/pipeline.ts";
import { reviewerPrompt } from "../src/core/prompts.ts";
import { seeded } from "../src/core/random.ts";
import { GAP, LETTERS, type MekItem } from "../src/core/types.ts";
import { validateDraft } from "../src/core/validate.ts";
import rawBank from "../src/data/bank.json";

const bank = rawBank as MekItem[];
const meta = { id: "x", topic: "Test", level: 2 as const };
const draft = () => structuredClone(bank[24]!) as MekItem;

describe("question bank", () => {
  it.each(bank.map((item) => [item.id, item] as const))("%s has a valid form", (_, item) => {
    const result = validateDraft(item, { ...item, gaps: undefined });
    expect(result.ok ? "ok" : result.reason).toBe("ok");
  });

  it("has unique ids and texts", () => {
    expect(new Set(bank.map((item) => item.id)).size).toBe(bank.length);
    expect(new Set(bank.map((item) => item.text)).size).toBe(bank.length);
  });
});

describe("validateDraft", () => {
  it.each<[string, (item: MekItem) => void]>([
    ["wrong number of words", (item) => item.options[1]!.words.pop()],
    ["duplicate options", (item) => (item.options[1]!.words = [...item.options[2]!.words])],
    ["three options", (item) => item.options.pop()],
    ["missing explanation", (item) => (item.options[3]!.why = "")],
    ["answer out of range", (item) => (item.answer = 4)],
    ["no gaps", (item) => (item.text = item.text.replaceAll(GAP, "ordet"))],
    ["answer given away", (item) => (item.text += ` De var ${item.options[0]!.words[1]}.`)],
  ])("rejects %s", (_, damage) => {
    const item = draft();
    damage(item);
    expect(validateDraft(item, meta).ok).toBe(false);
  });

  it("survives junk", () => {
    for (const junk of [null, 3, "text", [], {}, { text: GAP, options: [1, 2, 3, 4] }]) {
      expect(validateDraft(junk, meta).ok).toBe(false);
    }
  });
});

describe("exams", () => {
  it("fills whole tests with the pattern of the real exam and no repeats", () => {
    const exams = buildExams(bank);
    expect(exams).toHaveLength(27);
    for (const exam of exams) expect(exam.map(gapCount)).toEqual(EXAM_PATTERN);
    const ids = exams.flat().map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("spreads the answers over all four letters", () => {
    const items = buildExams(bank)[0]!;
    const slots = optionOrders(items, seeded(1)).map((order, i) => order.indexOf(items[i]!.answer));
    for (const slot of [0, 1, 2, 3]) {
      expect(slots.filter((value) => value === slot).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("judgeReview", () => {
  const item = bank[0]!;
  const order = [2, 0, 1, 3]; // the key is shown as B
  const good = { best: "B", verdicts: { A: "fel", B: "passar", C: "tveksamt", D: "fel" }, language: true, problem: "" };

  it("accepts one defensible answer", () => expect(judgeReview(item, order, good)).toBeNull());
  it("rejects another answer", () => expect(judgeReview(item, order, { ...good, best: "A" })).toBeTruthy());
  it("rejects two defensible answers", () =>
    expect(judgeReview(item, order, { ...good, verdicts: { ...good.verdicts, C: "passar" } })).toBeTruthy());
  it("rejects language faults", () => expect(judgeReview(item, order, { ...good, language: false })).toBeTruthy());
  it("rejects unreadable reviews", () => expect(judgeReview(item, order, null)).toBeTruthy());
});

describe("generateItems", () => {
  const request = { topic: "Ekonomi", gaps: 2 as const, level: 2 as const, count: 3 };

  it("keeps good questions, drops malformed and ambiguous ones, and never shows the key", async () => {
    const broken = draft();
    broken.options.pop();
    const prompts: string[] = [];
    const ask: AskModel = async (step, prompt) => {
      prompts.push(prompt);
      if (step === "write") return { items: [bank[24], broken, bank[25]] };
      // Solve by looking up the printed options in the bank, as a perfect reviewer would.
      const reviews = [bank[24]!, bank[25]!].map((item, i) => {
        const key = item.options[item.answer]!.words.join(" – ");
        const best = LETTERS.find((letter) => prompt.includes(`\n${letter} ${key}`))!;
        const verdicts: Record<string, string> = { A: "fel", B: "fel", C: "fel", D: "fel", [best]: "passar" };
        if (i === 1) verdicts[best === "A" ? "B" : "A"] = "passar";
        return { best, verdicts, language: true, problem: "" };
      });
      return { reviews };
    };
    const steps: string[] = [];
    const result = await generateItems(request, ask, { onStep: (step) => steps.push(step), random: seeded(5) });

    expect(steps).toEqual(["write", "check", "review"]);
    expect(result.accepted.map((item) => item.text)).toEqual([bank[24]!.text]);
    expect(result.rejected).toHaveLength(2);
    expect(prompts[1]).not.toContain(bank[24]!.options[0]!.why);
    expect(prompts[1]).not.toContain('"answer"');
  });

  it("rejects everything if the review is incomplete", async () => {
    const ask: AskModel = async (step) => (step === "write" ? { items: [bank[24], bank[25]] } : { reviews: [] });
    const result = await generateItems(request, ask);
    expect(result.accepted).toHaveLength(0);
    expect(result.rejected).toHaveLength(2);
  });

  it("prints shuffled options for the reviewer", () => {
    expect(reviewerPrompt([bank[0]!], [[3, 2, 1, 0]])).toContain(`D ${bank[0]!.options[0]!.words[0]}`);
  });
});

describe("cleanRequest", () => {
  it("accepts a valid request and rejects bad ones", () => {
    const valid = { topic: " Natur ", gaps: "mixed", level: 1, count: 3 };
    expect(cleanRequest(valid)).toEqual({ ...valid, topic: "Natur" });
    for (const bad of [null, { ...valid, topic: "" }, { ...valid, topic: "x".repeat(81) }, { ...valid, count: 50 }, { ...valid, level: 9 }]) {
      expect(cleanRequest(bad)).toBeNull();
    }
  });
});
