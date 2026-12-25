import { describe, expect, it } from "vitest";
import { isStacked, parseMath, piecesOf, plain, sidesOf, spoken } from "../src/core/math.ts";
import { pickMissed } from "../src/core/misses.ts";
import { FIXED, pickQuant, QUANT, QUANT_SETS, type QuantItem, type Source } from "../src/core/quant.ts";
import { seeded } from "../src/core/random.ts";
import { quantTasks, taskOrders } from "../src/core/reading.ts";
import { estimate, QUANTITATIVE } from "../src/core/scale.ts";
import raw from "../src/data/kvant.json";
import old from "../src/data/provpass.json";

const { sources, tasks } = raw as unknown as { sources: Source[]; tasks: QuantItem[] };
const TASKS = quantTasks({ sources, tasks });

describe("the tasks", () => {
  it("make whole tests with as many of each part as the exam", () => {
    for (let set = 1; set <= QUANT_SETS; set++) for (const { id, count } of QUANT) expect(tasks.filter((task) => task.set === set && task.part === id)).toHaveLength(count);
    expect(tasks).toHaveLength(QUANT_SETS * 40);
    expect(new Set(tasks.map(({ id }) => id)).size).toBe(tasks.length);
  });

  it("have different options, and a right one", () => {
    for (const { id, part, options, answer, quant } of TASKS) {
      expect(options.length, id).toBe(part === "nog" ? 5 : 4);
      expect(new Set(options).size, id).toBe(options.length);
      expect(options[answer], id).toBeDefined();
      expect(quant!.item.options === undefined, id).toBe(part in FIXED);
      // A note says what went wrong, so the right option has none.
      for (const at of Object.keys(quant!.item.wrong ?? {})) expect(options[Number(at)] !== undefined && Number(at) !== answer, id).toBe(true);
    }
  });

  it("have a question, a solution and what belongs to their part", () => {
    for (const { id, part, ask, one, two, source, why } of tasks) {
      expect(why.length, id).toBeGreaterThan(0);
      if (part !== "kva") expect(ask, id).toBeTruthy();
      expect(Boolean(one && two), id).toBe(part === "kva" || part === "nog");
      expect(sources.some((other) => other.id === source), id).toBe(part === "dtk");
    }
    for (const { id } of sources) expect(tasks.filter(({ source }) => source === id), id).toHaveLength(3);
  });

  it("spread the right letters", () => {
    for (const part of ["xyz", "kva", "dtk"]) {
      const own = tasks.filter((task) => task.part === part);
      for (let letter = 0; letter < 4; letter++) expect(own.filter(({ answer }) => answer === letter).length / own.length, `${part} ${letter}`).toBeGreaterThan(0.12);
    }
  });

  it("use only maths that can be shown", () => {
    const texts = tasks.flatMap(({ text = "", ask = "", one = "", two = "", options = [], why, tip = "", wrong = {} }) => [text, ask, one, two, ...options, ...why, tip, ...Object.values(wrong)]);
    for (const text of texts) {
      expect(text.split("$").length % 2, text).toBe(1);
      for (const { math, text: piece } of piecesOf(text)) if (math) expect(() => parseMath(piece), text).not.toThrow();
      else expect(piece, text).not.toMatch(/[\\{}^]|undefined/);
    }
  });

  it("have diagrams where every value fits its scale", () => {
    for (const { id, credit, figures } of sources) for (const figure of figures) {
      if (figure.kind === "draw") expect(credit, id).toBeUndefined();
      else expect(credit, id).toMatch(/^Källa: SCB/);
      if (figure.kind === "table") for (const row of figure.rows) expect(row, id).toHaveLength(figure.head.length);
      if ("series" in figure) for (const { values } of figure.series) {
        expect(values, id).toHaveLength(figure.labels.length);
        expect(Math.max(...values), id).toBeLessThanOrEqual(figure.top);
      }
    }
  });
});

describe("a round", () => {
  const xyz = tasks.filter(({ part }) => part === "xyz");
  it("takes new tasks first, then the missed ones", () => {
    const results = Object.fromEntries(xyz.slice(0, 55).map(({ id }, i) => [id, { last: i > 1 }]));
    const ids = pickQuant(xyz, results, 7, seeded(3)).map(({ id }) => id);
    expect(ids.toSorted()).toEqual([...xyz.slice(0, 2), ...xyz.slice(55)].map(({ id }) => id).toSorted());
  });

  it("keeps the questions to a diagram together and in order", () => {
    const round = pickQuant(tasks.filter(({ part }) => part === "dtk"), {}, 6, seeded(4));
    expect(round).toHaveLength(6);
    expect(round.slice(0, 3).map(({ source }) => source)).toEqual(Array(3).fill(round[0]!.source));
    expect(round.slice(0, 3).map(({ id }) => id)).toEqual(round.slice(0, 3).map(({ id }) => id).toSorted());
    const missed = pickMissed(TASKS.filter(({ part }) => part === "dtk").slice(0, 9), 9, seeded(1)).map(({ quant }) => quant!.item.source);
    expect(missed.filter((id, i) => id !== missed[i - 1])).toHaveLength(3);
  });

  it("never moves the options", () => {
    for (const [i, order] of taskOrders(TASKS, seeded(1)).entries()) expect(order).toEqual(TASKS[i]!.options.map((_, at) => at));
  });
});

describe("maths", () => {
  it("reads fractions, roots and powers inside each other", () => {
    expect(parseMath("\\frac{x^2}{\\sqrt{2}}")).toEqual([{ kind: "frac", over: [{ kind: "letter", text: "x" }, { kind: "up", to: [{ kind: "text", text: "2" }] }], under: [{ kind: "root", of: [{ kind: "text", text: "2" }] }] }]);
    expect(() => parseMath("\\frac{1}{2")).toThrow();
    expect(() => parseMath("\\pi")).toThrow();
  });

  it("tells a negative number from a subtraction", () => {
    const text = (source: string) => parseMath(source).map((node) => ("text" in node ? node.text : "?")).join("");
    expect(text("-3-2")).toBe("−3\u2009−\u20092");
    expect(text("x=-3")).toBe("x\u2009=\u2009−3");
    expect(text("2·(-3)")).toBe("2\u2009·\u2009(−3)");
  });

  it("can be read aloud and broken before a sign that compares", () => {
    expect(spoken(parseMath("\\frac{x+1}{2}=3^2"))).toBe("parentes x plus 1 slut parentes genom 2 är lika med 3 upphöjt till 2");
    expect(sidesOf(parseMath("a+b=c=2"))).toHaveLength(3);
    expect(isStacked(parseMath("3x+5=20"))).toBe(false);
    expect(plain("Vad är $\\frac{3}{4}-x^2$?")).toBe("Vad är 3/4−x^2?");
  });
});

it("uses the official table for the quantitative part", () => {
  expect(QUANTITATIVE.from).toEqual((old as { day: string; kvant: number[] }[]).find(({ day }) => day === "2026-10-18")!.kvant);
  expect(estimate(40, 40, QUANTITATIVE).score).toBe(2);
  expect(estimate(20, 40, QUANTITATIVE).score).toBe(0.9);
});
