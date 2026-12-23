import { describe, expect, it } from "vitest";
import type { ReadingText } from "../src/core/reading.ts";
import type { Word } from "../src/core/words.ts";
import raw from "../src/data/glosses.json";
import texts from "../src/data/reading.json";
import words from "../src/data/words.json";

const byId = new Map((texts as ReadingText[]).map((text) => [text.id, text]));

describe("hard words in the texts", () => {
  it("belong to a text in the right language", () => {
    for (const id of Object.keys(raw.las)) expect(byId.get(id)?.part, id).toBe("LÄS");
    for (const id of Object.keys(raw.elf)) expect(byId.get(id)?.part, id).toBe("ELF");
  });

  it("are practised words with a meaning, and come once per text", () => {
    const active = new Set((words as Word[]).filter(({ retired }) => !retired).map(({ word }) => word));
    for (const [id, names] of Object.entries(raw.las)) {
      expect(new Set(names).size, id).toBe(names.length);
      expect(names.filter((name) => !active.has(name)), id).toEqual([]);
    }
    for (const [id, pairs] of Object.entries(raw.elf)) {
      expect(new Set(pairs.map(([word]) => word)).size, id).toBe(pairs.length);
      for (const pair of pairs) expect(pair.every((part) => part.length > 2), `${id} ${pair}`).toBe(true);
    }
  });
});
