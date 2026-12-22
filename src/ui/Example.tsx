/** An example sentence. The word itself stands between asterisks in the data. */
export function Example({ text }: { text: string }) {
  const [before, word, after] = text.split("*");
  return <span className="example">{before}<b>{word}</b>{after}</span>;
}
