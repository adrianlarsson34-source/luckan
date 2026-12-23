import type { ReactNode } from "react";

export interface Choice {
  href: string;
  title: string;
  /** When to choose this. */
  text: string;
  action: string;
  art: ReactNode;
}

/** Start of a section: two main ways to practise, and smaller ones below. */
export function Hub({ title, lead, level, goal, main, why, more }: {
  title: string;
  lead: string;
  level: string | null;
  goal?: ReactNode;
  main: [Choice, Choice];
  why: ReactNode;
  more: { href: string; title: string; text: string }[];
}) {
  return (
    <section className="page hub">
      <div className="heading">
        <h1 className="big">{title}</h1>
        {level && <a className="streak" href="#framsteg">Din nivå <b>ca {level}</b></a>}
      </div>
      <p className="lead">{lead}</p>
      {goal}
      <div className="choices">
        {main.map((choice, i) => (
          <a key={choice.href} className={`choice-card ${i ? "race-card" : "calm"}`} href={choice.href}>
            <span className="art" aria-hidden="true">{choice.art}</span>
            <h2>{choice.title}</h2>
            <p>{choice.text}</p>
            <b>{choice.action}</b>
          </a>
        ))}
      </div>
      {why}
      <ul className="more">
        {more.map(({ href, title: name, text }) => (
          <li key={href}><a href={href}><strong>{name}</strong><span>{text}</span></a></li>
        ))}
      </ul>
    </section>
  );
}
