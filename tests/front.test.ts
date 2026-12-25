import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import bank from "../src/data/bank.json";
import maths from "../src/data/kvant.json";
import reading from "../src/data/reading.json";

const views = readFileSync(new URL("../src/ui/views.ts", import.meta.url), "utf8").match(/VIEWS = \{(.*?)\} as const/)![1]!;
const idea = readFileSync(new URL("../src/ui/Idea.tsx", import.meta.url), "utf8");

it("says how many questions explain their answers on the start page", () => {
  const explained = [
    ...bank.map(({ options }) => options.every(({ why }) => why)),
    ...reading.flatMap(({ questions }) => questions.map(({ why }) => Boolean(why))),
    ...maths.tasks.map(({ why }) => why.length > 0),
  ];
  expect(explained.every(Boolean)).toBe(true);
  expect(idea).toContain(`EXPLAINED = ${explained.length};`);
});

it("links the advantages on the start page to pages that exist", () => {
  const links = [...idea.matchAll(/href: "#([a-z-]+)/g)].map(([, view]) => view!);
  expect(links.length).toBeGreaterThan(5);
  for (const view of links) expect(views).toMatch(new RegExp(`[ "]${view}"?: "`));
});
