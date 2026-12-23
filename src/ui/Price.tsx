import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Beads } from "./beads.ts";
import { clamp } from "./motion.ts";
import { play } from "./sound.ts";

/** The top of the axis, in kronor. */
const TOP = 500;
const EXERCISES = [0, 250, 500, 750, 1000];
const ANSWERS = [
  (tried: number) => `Du försökte med ${tried} kr. Linjen vill tillbaka till 0.`,
  () => "Pris = 0 · antal uppgifter. Gånger noll blir det alltid noll.",
  (tried: number) => `${tried} kr? Nej. Utbildning ska inte vara en klassfråga.`,
];

/** What the site costs, as a graph from the quantitative part. The line can be pulled up, but it springs back to nothing. */
export function Price({ beads }: { beads: Beads | null }) {
  const [pulled, setPulled] = useState<{ x: number; price: number } | null>(null);
  const [tried, setTried] = useState<{ price: number; times: number }>({ price: 0, times: 0 });
  const line = useRef<HTMLDivElement>(null);
  const chart = useRef<HTMLDivElement>(null);
  const held = useRef(false);

  /** Moves the line to a point in the window. */
  const pull = (x: number, y: number) => {
    const { left, width, top, height } = line.current!.getBoundingClientRect();
    const room = chart.current!.clientHeight;
    const up = clamp(top + height / 2 - y, 0, room);
    const at = clamp((x - left) / width, 0.06, 0.94);
    beads?.pull((at - 0.5) * width, -up);
    const price = Math.round((up / room) * TOP / 5) * 5;
    if (price !== pulled?.price) play("bead", 0.6);
    setPulled({ x: at, price });
    return price;
  };
  const release = (price: number) => {
    held.current = false;
    beads?.pull(0, null);
    setPulled(null);
    if (price < 10) return;
    play("spring");
    setTried(({ times }) => ({ price, times: times + 1 }));
  };
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = true;
    pull(event.clientX, event.clientY);
  };
  const pluck = (event: KeyboardEvent) => {
    if (!["ArrowUp", "Enter", " "].includes(event.key)) return;
    event.preventDefault();
    const { left, width, top } = line.current!.getBoundingClientRect();
    const price = pull(left + width / 2, top - chart.current!.clientHeight * 0.5);
    setTimeout(() => release(price), 260);
  };
  return (
    <section className="tall wrap price" id="priset">
      <div className="two">
        <header>
          <p className="what">En graf, som i matten på provet</p>
          <h2>Försök höja priset</h2>
          <p className={tried.times ? "lead tried" : "lead"} role="status">
            {tried.times ? ANSWERS[(tried.times - 1) % ANSWERS.length]!(tried.price) : "Linjen visar vad Axiom kostar, från din första uppgift till din tusende. Dra den uppåt."}
          </p>
        </header>
        <div className="chart" ref={chart}>
          <ol className="kronor" aria-hidden="true">{[500, 400, 300, 200, 100, 0].map((price) => <li key={price}><span>{price}{price === TOP && " kr"}</span></li>)}</ol>
          <div className="line" ref={line} data-beads="line" />
          <div
            className="reach-line" role="button" tabIndex={0} aria-label="Försök dra upp priset"
            onPointerDown={grab} onPointerMove={(event) => { if (held.current) pull(event.clientX, event.clientY); }}
            onPointerUp={() => { if (held.current) release(pulled?.price ?? 0); }} onPointerCancel={() => { if (held.current) release(0); }} onKeyDown={pluck}
          />
          <b className={pulled ? "now held" : "now"} aria-hidden="true" style={{ "--x": pulled?.x ?? 0.5, "--up": (pulled?.price ?? 0) / TOP } as CSSProperties}>{pulled ? `${pulled.price} kr` : tried.times ? "0 kr" : "Dra här"}</b>
          <ol className="exercises" aria-hidden="true">{EXERCISES.map((count) => <li key={count}>{count.toLocaleString("sv-SE")}</li>)}</ol>
          <p className="axis">uppgifter du har gjort</p>
        </div>
        <a className={tried.times ? "main told" : "quiet told"} href="#kvant">Prova matteuppgifter</a>
      </div>
    </section>
  );
}
