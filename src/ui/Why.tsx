import type { ReactNode } from "react";

/** A small box beside a function that says why it is made the way it is. The rest is on the page about how the site works. */
export function Why({ title, part, children }: { title: string; /** The part of that page, if it says more there. */ part?: string; children: ReactNode }) {
  return (
    <aside className="why-box">
      <h2>{title}</h2>
      <p>{children}{part && <> <a href={`#sa-funkar/${part}`}>Läs mer</a></>}</p>
    </aside>
  );
}
