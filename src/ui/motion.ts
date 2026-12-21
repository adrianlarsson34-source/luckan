import { useEffect, useRef, type RefObject } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/**
 * Follows how far an element has been scrolled, from 0 to 1, with a little inertia.
 * "pin": from its top meeting the top of the window to its bottom meeting the bottom.
 * "pass": from entering the window at the bottom to leaving it at the top.
 */
export function useScroll(ref: RefObject<HTMLElement | null>, mode: "pin" | "pass", onMove: (progress: number) => void) {
  const callback = useRef(onMove);
  callback.current = onMove;
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const still = calm();
    let frame = 0;
    let shown = -1;
    const target = () => {
      const { top, height } = element.getBoundingClientRect();
      return mode === "pin"
        ? clamp(-top / Math.max(1, height - innerHeight))
        : clamp((innerHeight - top) / (height + innerHeight));
    };
    const step = () => {
      const goal = target();
      const next = still || shown < 0 || Math.abs(goal - shown) < 0.0005 ? goal : shown + (goal - shown) * 0.2;
      frame = next === goal ? 0 : requestAnimationFrame(step);
      if (next === shown) return;
      shown = next;
      callback.current(next);
    };
    const wake = () => {
      frame ||= requestAnimationFrame(step);
    };
    step();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
    };
  }, [ref, mode]);
}
