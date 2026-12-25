import { useEffect, useRef, useState, type ReactNode } from "react";
import { Today, useAgenda } from "./Agenda.tsx";
import type { Progress } from "./store.ts";

interface Entry { href: string; title: string; text: string }
export interface Group { title: string; href: string; entries: readonly Entry[] }

/** Everything there is to practise in the verbal part, in the menu and on the page #verbal. */
export const VERBAL_PARTS: readonly Group[] = [
  {
    title: "Ord", href: "#ord",
    entries: [
      { href: "#ordkort", title: "Ordkort", text: "Vänd kort. Orden kommer tillbaka innan du glömmer dem." },
      { href: "#ordtest", title: "Ordtest", text: "Tio ord med fem svarsförslag, som på provet." },
      { href: "#ordled", title: "Ordled", text: "Delarna som svåra ord är byggda av." },
      { href: "#ordpar", title: "Ordpar", text: "Ord som är lätta att blanda ihop." },
      { href: "#ordlista", title: "Ordlista", text: "Slå upp och läs igenom alla ord." },
    ],
  },
  {
    title: "MEK", href: "#mek",
    entries: [
      { href: "#trana", title: "Öva i lugn och ro", text: "En uppgift i taget, med förklaring direkt." },
      { href: "#prov", title: "MEK-pass", text: "På tid, som på riktiga provet." },
      { href: "#dagens", title: "Dagens lucka", text: "En uppgift om dagen, samma för alla." },
    ],
  },
  {
    title: "Läsning", href: "#lasa",
    entries: [
      { href: "#las", title: "Svenska texter", text: "Delprovet LÄS." },
      { href: "#elf", title: "Engelska texter", text: "Delprovet ELF." },
      { href: "#engelska", title: "Engelska ord", text: "Orden som ofta avgör om du hänger med." },
    ],
  },
  {
    title: "Blandat", href: "#helprov",
    entries: [
      { href: "#fem", title: "Öva 5 minuter", text: "Sex ord och tre MEK, blandat." },
      { href: "#helprov", title: "Helt provpass", text: "40 uppgifter på 55 minuter." },
    ],
  },
];

export const QUANT_PARTS: readonly (Entry & { id: string })[] = [
  { id: "xyz", href: "#kvant/xyz", title: "XYZ", text: "Matematisk problemlösning" },
  { id: "kva", href: "#kvant/kva", title: "KVA", text: "Kvantitativa jämförelser" },
  { id: "nog", href: "#kvant/nog", title: "NOG", text: "Kvantitativa resonemang" },
  { id: "dtk", href: "#kvant/dtk", title: "DTK", text: "Diagram, tabeller och kartor" },
];

export const QUANT_GROUPS: readonly Group[] = [
  { title: "Fyra delprov", href: "#kvant", entries: QUANT_PARTS },
  {
    title: "Allt på en gång", href: "#kvantpass",
    entries: [
      { href: "#kvantpass", title: "Helt provpass", text: "40 uppgifter på 55 minuter." },
      { href: "#provpass", title: "Gamla högskoleprov", text: "Riktiga prov med svarshäfte, klocka och poäng." },
    ],
  },
];

/** A word in the menu that opens a panel with what is under it, for a mouse and for the keyboard. On a phone it is an ordinary link. */
export function Drop({ href, name, short, current, groups }: { href: string; name: string; short: string; current: "page" | "true" | undefined; groups: readonly Group[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** A little slow to open and close, so that it does not flash when the pointer only passes. */
  const turn = (to: boolean, wait: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(to), wait);
  };
  useEffect(() => {
    const close = () => setOpen(false);
    addEventListener("hashchange", close);
    return () => {
      clearTimeout(timer.current);
      removeEventListener("hashchange", close);
    };
  }, []);
  return (
    <div
      ref={box} className={open ? "drop open" : "drop"}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") turn(true, 90); }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") turn(false, 220); }}
      onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); box.current!.querySelector("a")!.focus(); } }}
      onBlur={(event) => { if (!box.current!.contains(event.relatedTarget)) setOpen(false); }}
    >
      <a href={href} aria-current={current} onClick={() => { clearTimeout(timer.current); setOpen(false); }}><span className="long">{name}</span><span className="short">{short}</span></a>
      <button type="button" aria-expanded={open} aria-label={`Visa allt under ${name}`} onClick={() => { clearTimeout(timer.current); setOpen(!open); }}><i aria-hidden="true" /></button>
      {open && (
        <div className="panel">
          {groups.map((group) => (
            <div key={group.title}>
              <a className="group" href={group.href}>{group.title}</a>
              <ul>{group.entries.map(({ href: to, title, text }) => <li key={to}><a href={to}><b>{title}</b><small>{text}</small></a></li>)}</ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** What each part is about, and a small picture of a task in it. */
const DOORS: Record<string, { text: string; action: string; art: ReactNode }> = {
  Ord: { text: "Svåra ord som kommer tillbaka innan du glömmer dem.", action: "Öva ord", art: <p className="art-word"><s>?</s> koncis</p> },
  MEK: { text: "Fyll luckorna i korta texter och se varför svaret passar.", action: "Öva MEK", art: <p className="art-gap">Ingen <i /> utan eld.</p> },
  Läsning: { text: "Läs en text på svenska eller engelska och svara på frågor.", action: "Läs en svensk text", art: <p className="art-text"><i /><i /><i /><i /></p> },
};

interface Way { title: string; href: string; art: ReactNode; text: string; action: string; to: string; more: ReactNode[] }
/** The parts to practise, side by side, each with one clear way in. */
export function Ways({ ways }: { ways: readonly Way[] }) {
  return (
    <div className={ways.length === 4 ? "doors four" : "doors"}>
      {ways.map(({ title, href, art, text, action, to, more }) => (
        <section key={title}>
          <div className="door-art" aria-hidden="true">{art}</div>
          <h2><a href={href}>{title}</a></h2>
          <p>{text}</p>
          <a className="main" href={to}>{action}</a>
          <ul>{more.map((entry, i) => <li key={i}>{entry}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}

/** The three verbal parts. */
export const Doors = () => (
  <Ways ways={VERBAL_PARTS.filter(({ title }) => DOORS[title]).map(({ title, href, entries: [first, ...others] }) => (
    { ...DOORS[title]!, title, href, to: first!.href, more: others.map((entry) => <a href={entry.href}>{entry.title}</a>) }
  ))} />
);

/** The verbal part: one clear way in to each part, and the other choices in small. */
export function Verbal({ progress }: { progress: Progress }) {
  const agenda = useAgenda(progress);
  return (
    <section className="page">
      <h1>Verbala delen</h1>
      {!agenda.fresh && <Today agenda={agenda} />}
      <Doors />
      <div className="whole-pass">
        <div><h2>Helt provpass</h2><p>Allt på en gång, som på provdagen. 40 uppgifter på 55 minuter.</p></div>
        <a className="main" href="#helprov">Välj provpass</a>
        <a className="quiet" href="#provpass">Gamla högskoleprov</a>
      </div>
      {agenda.fresh && <Today agenda={agenda} />}
    </section>
  );
}
