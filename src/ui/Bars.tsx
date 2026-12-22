import type { Tries } from "./store.ts";

/** The share of right answers per kind of question. */
export function Bars({ rows }: { rows: ({ name: string } & Tries)[] }) {
  return rows.map(({ name, right, total }) => (
    <div className="bar" key={name}>
      <span>{name}</span>
      <i><b style={{ width: `${total ? Math.round((100 * right) / total) : 0}%` }} /></i>
      <span>{total ? `${right} av ${total}` : "Ej provat"}</span>
    </div>
  ));
}
