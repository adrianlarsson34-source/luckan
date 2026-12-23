import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Beads } from "./beads.ts";
import { clamp } from "./motion.ts";
import { play } from "./sound.ts";

/** The longest side, in beads. Must be the same as in home.css and beads.ts, which read it from data-most. */
const MOST = 60;
const LEAST = 5;
const START = { part: 25, whole: 48 };
const OPTIONS = [`${START.part} % av ${START.whole}`, `${START.whole} % av ${START.part}`, "De är lika stora"];
const RIGHT = 2;

const number = (value: number) => value.toLocaleString("sv-SE", { maximumFractionDigits: 2 });

/** A taste of the quantitative part: a field of beads that shows why a percentage can be turned around. The visitor guesses first. */
export function Percent({ beads }: { beads: Beads | null }) {
  /** Beads across and down. Together they are the percentage times the number, so each bead is a hundredth. */
  const [[part, whole], setSides] = useState([START.part, START.whole]);
  const [pick, setPick] = useState<number | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const grip = useRef<{ x: number; y: number; part: number; whole: number } | null>(null);
  const turned = useRef(false);
  useEffect(() => {
    beads?.change(field.current!, turned.current);
    turned.current = false;
  }, [beads, part, whole]);

  const flip = () => {
    turned.current = true;
    setSides([whole, part]);
  };
  const resize = (across: number, down: number) => {
    const next = [across, down].map((side) => clamp(Math.round(side), LEAST, MOST)) as [number, number];
    if (next[0] === part && next[1] === whole) return;
    play("bead", 0.6);
    setSides(next);
  };
  const hold = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    grip.current = { x: event.clientX, y: event.clientY, part, whole };
  };
  const drag = ({ clientX, clientY }: PointerEvent) => {
    const from = grip.current;
    if (!from) return;
    const { width, height } = field.current!.getBoundingClientRect();
    // The field grows from its middle, so the corner moves half as far as the side.
    const beadsPerPixel = (2 * MOST) / Math.min(width, height);
    resize(from.part + (clientX - from.x) * beadsPerPixel, from.whole + (clientY - from.y) * beadsPerPixel);
  };
  const drop = () => { grip.current = null; };
  const step = (event: KeyboardEvent) => {
    const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] ?? [0, 0];
    if (!x && !y) return;
    event.preventDefault();
    resize(part + x!, whole + y!);
  };
  return (
    <section className="tall wrap percent" id="matte">
      <div className="two">
        <header>
          <p className="what">Från matten, den kvantitativa delen</p>
          <h2>Vilket är störst?</h2>
        </header>
        <div className="slot" ref={field} data-beads="field" data-across={part} data-down={whole} data-most={MOST}>
          <div className="field" style={{ "--across": part / MOST, "--down": whole / MOST } as CSSProperties}>
            <b className="across" aria-hidden="true">{part}</b>
            <b className="down" aria-hidden="true">{whole}</b>
            {pick !== null && (
              <button
                type="button" className="corner-grip" aria-label={`Ändra talen med piltangenterna. Nu ${part} procent av ${whole}.`}
                onPointerDown={hold} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop} onKeyDown={step}
              />
            )}
          </div>
        </div>
        <div className="told-percent">
          {pick === null ? (
            <div className="try-options">
              {OPTIONS.map((option, i) => (
                <button key={option} type="button" onClick={() => { setPick(i); play(i === RIGHT ? "right" : "wrong"); flip(); }}>{option}</button>
              ))}
            </div>
          ) : (
            <>
              <p className="equal" role="status"><span>{part} % av {whole}</span> <span>= {number((part * whole) / 100)} =</span> <span>{whole} % av {part}</span></p>
              <p className="lead">{pick === RIGHT ? "Rätt!" : "De är lika stora."} Vänder man på rutan är det fortfarande lika många kulor. Därför är 48 % av 25 samma sak som en fjärdedel av 48, alltså 12.</p>
              <p className="because-line">Dra i hörnet och prova egna tal.</p>
              <div className="go">
                <a className="main" href="#kvant">Prova fler matteuppgifter</a>
                <button type="button" className="quiet" onClick={() => { play("snap"); flip(); }}>Vänd på rutan</button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
