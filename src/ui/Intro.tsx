import { number } from "./format.tsx";
import { Name } from "./Name";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { total } from "virtual:front";
import { wordsFor } from "../core/goal.ts";
import { paceForAll } from "../core/memory.ts";
import { decimal } from "../core/scale.ts";
import { useExam } from "./ExamDay.tsx";
import { calm } from "./motion.ts";
import { play } from "./sound.ts";

interface Choice { word: string; said: string; right: boolean; level?: number }

const FIRST: Choice[] = [
  { word: "klassresa", right: false, said: "En klassresa är när någon byter samhällsklass. Det får utbildning gärna vara." },
  { word: "klassfråga", right: true, said: "Rätt. En klassfråga är något som avgörs av vilken samhällsklass man tillhör. Utbildning ska inte vara det, så allt här är gratis." },
  { word: "klassiker", right: false, said: "En klassiker är något som håller länge. Det får utbildning också gärna vara." },
  { word: "klassträff", right: false, said: "På en klassträff ses gamla klasskamrater igen. Trevligt, men inte det vi menar." },
];
const LEVELS = [0.9, 1.2, 1.5, 1.8, 2];

/** Moves an element once. Resolves at once for those who want less motion. */
const move = (element: Element, frames: Keyframe[], options: KeyframeAnimationOptions) =>
  calm() ? Promise.resolve() : element.animate(frames, { easing: "cubic-bezier(.2, .8, .2, 1)", ...options }).finished.then(() => {}, () => {});

/** Whether two elements are close enough for a dropped word to land in the gap. */
function meets(tile: Element, gap: Element) {
  const [a, b] = [tile.getBoundingClientRect(), gap.getBoundingClientRect()];
  return Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < (a.width + b.width) / 2 + 20 && Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < (a.height + b.height) / 2 + 20;
}

/**
 * Two sentences with a gap, which a visitor meets once. The first says what the site stands for and shows how the
 * exercises work, the second sets the goal. `done` gets the goal, if one was chosen, and where its word stood.
 */
export function Intro({ done }: { done: (level: number | null, from: DOMRect | null) => void }) {
  const { time } = useExam();
  const [step, setStep] = useState(0);
  const [placed, setPlaced] = useState<number | null>(null);
  const [fallen, setFallen] = useState<readonly number[]>([]);
  const [said, setSaid] = useState<string | null>(null);
  const [near, setNear] = useState(false);
  const busy = useRef(false);
  const page = useRef<HTMLElement>(null);
  const gap = useRef<HTMLSpanElement>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  /** A drag also ends in a click, which must not count twice. */
  const dragged = useRef(false);
  /** Where the word that is on its way to the gap came from. */
  const start = useRef<DOMRect | null>(null);
  const width = useRef(0);

  const date = time ? ` den ${new Date(time).toLocaleDateString("sv-SE", { day: "numeric", month: "long" })}` : "";
  const goals: Choice[] = [
    ...LEVELS.map((level) => {
      const words = wordsFor(level, total);
      const pace = paceForAll(words, Date.now(), time);
      return { word: decimal(level), right: true, level, said: `Då föreslår vi ${number(words)} ord.${pace ? ` Det blir ${pace} nya om dagen fram till provet.` : ""} Siffran är vår egen uppskattning.` };
    }),
    { word: "mitt bästa", right: true, said: "Då börjar vi lugnt, med 5 nya ord om dagen. Du kan ställa in ett mål när du vill." },
  ];
  const choices = step ? goals : FIRST;
  const chosen = placed === null ? null : choices[placed]!;

  useEffect(() => {
    scrollTo(0, 0);
    void move(page.current!.querySelector(".gap-line")!, [{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "none" }], { duration: 650 });
    void move(page.current!.querySelector(".gap-low")!, [{ opacity: 0 }, { opacity: 1 }], { duration: 650, delay: 150, fill: "backwards" });
  }, [step]);

  // The word flies from its tile to the gap. A wrong one falls out again.
  useLayoutEffect(() => {
    if (placed === null || !start.current) return;
    const from = start.current;
    start.current = null;
    const word = gap.current!.firstElementChild!;
    const to = word.getBoundingClientRect();
    const { right, said: told } = choices[placed]!;
    busy.current = true;
    void (async () => {
      void move(gap.current!, [{ width: `${width.current}px` }, { width: `${gap.current!.offsetWidth}px` }], { duration: 420 });
      await move(word, [{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.height / to.height})` }, { transform: "none" }], { duration: 520 });
      play("snap");
      setSaid(told);
      if (right) play("right");
      else {
        play("wrong");
        await move(word, [{ transform: "none" }, { transform: "rotate(-5deg)" }, { transform: "rotate(4deg)" }, { transform: "none" }], { duration: 340 });
        await move(word, [{ transform: "none", opacity: 1 }, { transform: "translateY(46vh) rotate(16deg)", opacity: 0 }], { duration: 560, easing: "cubic-bezier(.5, 0, .9, .5)" });
        setFallen((before) => [...before, placed]);
        setPlaced(null);
      }
      busy.current = false;
    })();
  }, [placed]);

  const put = (i: number) => {
    if (busy.current || i === placed) return;
    const tile = tiles.current[i]!;
    start.current = tile.getBoundingClientRect();
    width.current = gap.current!.offsetWidth;
    tile.style.transform = "";
    setPlaced(i);
  };
  const lift = (event: PointerEvent<HTMLButtonElement>) => {
    if (busy.current) return;
    drag.current = { x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const carry = (event: PointerEvent<HTMLButtonElement>) => {
    const held = drag.current;
    if (!held) return;
    const [x, y] = [event.clientX - held.x, event.clientY - held.y];
    held.moved ||= Math.hypot(x, y) > 8;
    if (!held.moved) return;
    event.currentTarget.style.transform = `translate(${x}px, ${y}px) rotate(${x * 0.02}deg)`;
    setNear(meets(event.currentTarget, gap.current!));
  };
  const drop = (event: PointerEvent<HTMLButtonElement>, i: number) => {
    const held = drag.current;
    drag.current = null;
    setNear(false);
    if (!held?.moved) return;
    dragged.current = true;
    setTimeout(() => { dragged.current = false; });
    const tile = event.currentTarget;
    if (event.type === "pointerup" && meets(tile, gap.current!)) return put(i);
    const from = tile.style.transform;
    tile.style.transform = "";
    void move(tile, [{ transform: from }, { transform: "none" }], { duration: 480 });
  };

  const show = (next: number) => {
    setStep(next);
    setPlaced(null);
    setFallen([]);
    setSaid(null);
  };
  const go = async () => {
    if (busy.current || !chosen) return;
    const box = gap.current!.firstElementChild!.getBoundingClientRect();
    if (step) return done(chosen.level ?? null, box);
    // The word grows until it is the next page.
    busy.current = true;
    const cover = page.current!.querySelector<HTMLElement>(".grow")!;
    await move(cover, [
      { visibility: "visible", clipPath: `inset(${box.top}px ${innerWidth - box.right}px ${innerHeight - box.bottom}px ${box.left}px round 10px)` },
      { visibility: "visible", clipPath: "inset(0 0 0 0 round 0)" },
    ], { duration: 760, easing: "cubic-bezier(.7, 0, .2, 1)" });
    busy.current = false;
    show(1);
  };

  const hole = (
    <span ref={gap} className={chosen ? "space full" : near ? "space near" : "space"}>{chosen ? <b>{chosen.word}</b> : <>{"\u00a0"}<span className="sr">lucka</span></>}</span>
  );
  return (
    <section className={step ? "intro second" : "intro"} ref={page} aria-label="Välkommen">
      <header>
        <span className="brand"><Name /></span>
        <span className="steps-left" aria-hidden="true"><i className={step ? "" : "now"} /><i className={step ? "now" : ""} /></span>
        <button type="button" className="skip" onClick={() => !busy.current && done(null, null)}>Hoppa över</button>
      </header>
      <h1 className="gap-line" key={step}>
        {step ? <>Jag siktar på {hole} på <span className="nowrap">provet{date}.</span></> : <>Utbildning ska inte <span className="together">vara en {hole}.</span></>}
      </h1>
      <div className="gap-low">
        <p className="told-line" role="status">{said ?? (step ? "Välj den poäng du vill nå på högskoleprovet. Du kan ändra dig när du vill." : "Gratis övning till högskoleprovet. Börja med att fylla i luckan.")}</p>
        <div className="tiles">
          {choices.map(({ word, right }, i) => (
            <button
              key={word} type="button" ref={(tile) => { tiles.current[i] = tile; }} className={i === placed ? "in" : undefined}
              disabled={fallen.includes(i) || (chosen?.right && !right)}
              onPointerDown={lift} onPointerMove={carry} onPointerUp={(event) => drop(event, i)} onPointerCancel={(event) => drop(event, i)}
              onClick={() => { if (!dragged.current) put(i); }}
            >{word}</button>
          ))}
        </div>
        <div className="onward">
          {step > 0 && <button type="button" className="back-link" onClick={() => !busy.current && show(0)}>Tillbaka</button>}
          {chosen?.right && said && <button type="button" className="next" onClick={() => void go()}>{step ? "Visa mina ord" : "Fortsätt"}</button>}
        </div>
      </div>
      <div className="grow" />
    </section>
  );
}
