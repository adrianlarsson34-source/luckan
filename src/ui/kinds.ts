import type { Kind } from "../core/history.ts";

/** What the eight subtests are called in the statistics, and where to practise them. */
export const KIND: Record<Kind, { name: string; /** In the middle of a sentence. */ spoken: string; href: string }> = {
  ord: { name: "Ord", spoken: "ord", href: "#ordtest" },
  las: { name: "Läs", spoken: "svensk läsning", href: "#las" },
  mek: { name: "MEK", spoken: "MEK", href: "#trana" },
  elf: { name: "ELF", spoken: "engelsk läsning", href: "#elf" },
  xyz: { name: "XYZ", spoken: "XYZ", href: "#kvant/xyz" },
  kva: { name: "KVA", spoken: "KVA", href: "#kvant/kva" },
  nog: { name: "NOG", spoken: "NOG", href: "#kvant/nog" },
  dtk: { name: "DTK", spoken: "DTK", href: "#kvant/dtk" },
};
