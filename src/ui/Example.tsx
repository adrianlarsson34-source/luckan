/** An example sentence. The word itself stands between asterisks in the data; an expression can be split into several marked parts. */
export function Example({ text }: { text: string }) {
  return <span className="example">{text.split("*").map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</span>;
}
