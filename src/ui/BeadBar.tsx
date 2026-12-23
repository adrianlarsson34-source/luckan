import { useEffect, useRef } from "react";
import { calm } from "./motion.ts";
import type { Theme } from "./theme.ts";

const COLOURS: Record<Theme, { own: string; other: string }> = {
  light: { own: "#f4470f", other: "#5b7fc0" },
  dark: { own: "#ff5a1f", other: "#7f92cc" },
};
/** Shades from the back of the bar to the front. */
const SHADES = 4;
const RATIO = 2;
/** Beads around the bar, and how far apart they are along it, counted in beads. */
const AROUND = 9;
const STEP = 0.8;

/** One bead in each shade, drawn once and then copied. */
function stamps(colour: string, size: number) {
  return Array.from({ length: SHADES }, (_, i) => {
    const stamp = document.createElement("canvas");
    stamp.width = stamp.height = Math.ceil(size);
    const pen = stamp.getContext("2d")!;
    const r = size / 2;
    pen.beginPath();
    pen.arc(r, r, r, 0, 2 * Math.PI);
    pen.fillStyle = colour;
    pen.fill();
    const light = pen.createRadialGradient(r * 0.65, r * 0.5, 0, r, r, r);
    light.addColorStop(0, "rgba(255,255,255,.6)");
    light.addColorStop(0.45, "rgba(255,255,255,0)");
    light.addColorStop(1, "rgba(0,0,40,.4)");
    pen.fillStyle = light;
    pen.fill();
    pen.globalCompositeOperation = "source-atop";
    pen.fillStyle = `rgba(0,0,40,${0.42 * (1 - i / (SHADES - 1))})`;
    pen.fillRect(0, 0, size, size);
    return stamp;
  });
}

/** A bar of beads that grows to its length and then turns slowly, with a wave running through it. */
export function BeadBar({ share, own }: { share: number; own: boolean }) {
  const sheet = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = sheet.current!;
    const pen = canvas.getContext("2d");
    if (!pen) return;
    const still = calm();
    let [frame, began, seen] = [0, 0, false];
    let [width, height] = [0, 0];
    let beads: HTMLCanvasElement[] = [];
    const size = () => height * 0.23;
    const measure = () => {
      [width, height] = [canvas.clientWidth * RATIO, canvas.clientHeight * RATIO];
      [canvas.width, canvas.height] = [width, height];
      const theme: Theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      beads = stamps(COLOURS[theme][own ? "own" : "other"], Math.max(1, size()));
    };
    const draw = (now: number) => {
      if (!width || !height) return;
      began ||= now;
      const time = still ? 0 : (now - began) / 1000;
      const grown = still ? 1 : 1 - (1 - Math.min(1, time / 1.1)) ** 3;
      const bead = size();
      const r = height * 0.29;
      const long = Math.max(bead * 2, (width - bead) * share * grown);
      pen.clearRect(0, 0, width, height);
      // From the back to the front, so that the near beads cover the far ones.
      for (let shade = 0; shade < SHADES; shade++) {
        for (let x = 0, column = 0; x <= long; x += bead * STEP, column++) {
          for (let k = 0; k < AROUND; k++) {
            const angle = (k / AROUND) * 2 * Math.PI + column * 0.35 + time * 0.2;
            const near = (Math.cos(angle) + 1) / 2;
            if (Math.min(SHADES - 1, Math.floor(near * SHADES)) !== shade) continue;
            const wave = Math.sin(x / (height * 1.5) - time * 0.7) * height * 0.035;
            pen.drawImage(beads[shade]!, x, height / 2 + r * Math.sin(angle) + wave - bead / 2);
          }
        }
      }
    };
    const tick = (now: number) => {
      draw(now);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      if (still) draw(performance.now());
      else if (seen) frame = requestAnimationFrame(tick);
    };
    // Nothing is drawn while the bar is out of sight.
    const watch = new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; start(); });
    const remeasure = () => { measure(); start(); };
    const resized = new ResizeObserver(remeasure);
    const recoloured = new MutationObserver(remeasure);
    watch.observe(canvas);
    resized.observe(canvas);
    recoloured.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      resized.disconnect();
      recoloured.disconnect();
    };
  }, [share, own]);
  return <canvas ref={sheet} className="bead-bar" aria-hidden="true" />;
}
