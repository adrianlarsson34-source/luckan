import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** Two boxes that happen to share a name get each other's looks. That once broke the statistics when a new page was added. */
it("gives each name its looks in one place", () => {
  const style = readFileSync(new URL("../src/ui/style.css", import.meta.url), "utf8");
  const lines = new Map<string, number[]>();
  style.split("\n").forEach((line, i) => {
    const name = /^(\.[a-z-]+) \{/.exec(line)?.[1];
    if (name) lines.set(name, [...(lines.get(name) ?? []), i + 1]);
  });
  // A rule may be split in two right after each other.
  const apart = [...lines].filter(([, at]) => at.at(-1)! - at[0]! > 20);
  expect(apart).toEqual([]);
});
