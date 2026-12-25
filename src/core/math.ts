/** A piece of maths: plain signs, a letter, a fraction, a root or something raised. */
export type MathNode =
  | { kind: "text"; text: string }
  | { kind: "letter"; text: string }
  | { kind: "frac"; over: MathNode[]; under: MathNode[] }
  | { kind: "root"; of: MathNode[] }
  | { kind: "up"; to: MathNode[] };

const BINARY = "=+−·<>≤≥≠/";
const RELATION = "=<>≤≥≠";

/** Reads the small part of TeX that the tasks use: \frac{}{}, \sqrt{}, ^x and ^{}. A minus sign is written as an ordinary hyphen. */
export function parseMath(source: string, small = false): MathNode[] {
  let at = 0;
  const group = (inner: boolean): MathNode[] => {
    if (source[at] !== "{") return parseMath(source[at++] ?? "", inner);
    const from = ++at;
    for (let depth = 1; depth; at++) {
      if (at >= source.length) throw new SyntaxError(`A bracket is missing in ${source}`);
      if (source[at] === "{") depth++;
      if (source[at] === "}") depth--;
    }
    return parseMath(source.slice(from, at - 1), inner);
  };
  const nodes: MathNode[] = [];
  const text = (piece: string) => {
    const last = nodes.at(-1);
    if (last?.kind === "text") last.text += piece;
    else nodes.push({ kind: "text", text: piece });
  };
  /** The sign before, spaces left out, which tells a minus sign from subtraction. */
  let before = "";
  while (at < source.length) {
    const sign = source[at]!;
    if (source.startsWith("\\frac", at)) {
      at += 5;
      nodes.push({ kind: "frac", over: group(small), under: group(small) });
      before = "}";
    } else if (source.startsWith("\\sqrt", at)) {
      at += 5;
      nodes.push({ kind: "root", of: group(small) });
      before = "}";
    } else if (sign === "\\") throw new SyntaxError(`Unknown command in ${source}`);
    else if (sign === "^") {
      at++;
      nodes.push({ kind: "up", to: group(true) });
      before = "}";
    } else {
      at++;
      const shown = sign === "-" ? "−" : sign;
      if (/[a-zåäö]/i.test(sign)) nodes.push({ kind: "letter", text: sign });
      else if (BINARY.includes(shown) && shown !== "/" && !small && before && !(BINARY + "(,").includes(before)) text(`\u2009${shown}\u2009`);
      else text(shown);
      if (sign !== " ") before = shown;
    }
  }
  return nodes;
}

const SPOKEN: Record<string, string> = { "·": "gånger", "−": "minus", "+": "plus", "=": "är lika med", "<": "är mindre än", ">": "är större än", "≤": "är mindre än eller lika med", "≥": "är större än eller lika med", "≠": "är inte lika med", "/": "delat med", "°": "grader", "%": "procent", "π": "pi" };
const isSingle = (nodes: MathNode[]) => nodes.length === 1 && (nodes[0]!.kind === "letter" || (nodes[0]!.kind === "text" && /^[\d,\s]+$/.test(nodes[0]!.text)));
const wrapped = (nodes: MathNode[]) => (isSingle(nodes) ? spoken(nodes) : `parentes ${spoken(nodes)} slut parentes`);

/** The same in words, for a screen reader. */
export const spoken = (nodes: MathNode[]): string =>
  nodes.map((node) => {
    if (node.kind === "frac") return ` ${wrapped(node.over)} genom ${wrapped(node.under)} `;
    if (node.kind === "root") return ` roten ur ${wrapped(node.of)} `;
    if (node.kind === "up") return ` upphöjt till ${wrapped(node.to)} `;
    return node.text.replace(/[·−+=<>≤≥≠/°%π]/g, (sign) => ` ${SPOKEN[sign]} `);
  }).join("").replace(/[ \u2009]+/g, " ").trim();

/** Whether something is higher than a line of text, or sits above it. */
export const isStacked = (nodes: MathNode[]) => nodes.some(({ kind }) => kind !== "text" && kind !== "letter");
/** Whether a line may be broken here: before a sign that compares two sides. */
export const sidesOf = (nodes: MathNode[]): MathNode[][] =>
  nodes.reduce<MathNode[][]>((sides, node) => {
    const [first = "", ...rest] = node.kind === "text" ? node.text.split(new RegExp(`(?=\u2009[${RELATION}]\u2009)`)) : [];
    if (node.kind !== "text") sides.at(-1)!.push(node);
    else {
      if (/^\u2009/.test(first) && RELATION.includes(first[1]!) && sides.at(-1)!.length) sides.push([]);
      sides.at(-1)!.push({ kind: "text", text: first });
      for (const text of rest) sides.push([{ kind: "text", text }]);
    }
    return sides;
  }, [[]]);

/** A text cut into what is ordinary text and what is maths, which stands between dollar signs. */
export const piecesOf = (text: string): { math: boolean; text: string }[] =>
  text.split("$").map((piece, i) => ({ math: i % 2 === 1, text: piece })).filter(({ text: piece }) => piece);

/** A task as one line of ordinary text, for a list. */
export const plain = (text: string) =>
  piecesOf(text).map(({ math, text: piece }) => (math ? piece.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2").replace(/\\sqrt/g, "√").replace(/[{}]/g, "").replace(/-/g, "−") : piece)).join("").replace(/\s+/g, " ");
