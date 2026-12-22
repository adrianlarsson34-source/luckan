import { useEffect, useRef, type RefObject } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/**
 * Follows how far an element has been scrolled, from 0 to 1, with a little inertia.
 * It starts when the element enters the window at the bottom and ends when it leaves at the top.
 */
export function useScroll(ref: RefObject<HTMLElement | null>, onMove: (progress: number) => void) {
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
      return clamp((innerHeight - top) / (height + innerHeight));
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
  }, [ref]);
}

/** The option that a letter or a number stands for, or -1. */
export const slotOf = ({ key }: KeyboardEvent) => (key.length === 1 ? Math.max("abcde".indexOf(key.toLowerCase()), "12345".indexOf(key)) : -1);

/** Whether Enter should lead on to the next question. On any other button than the chosen option it presses the button. */
export function isOnward(event: KeyboardEvent) {
  const pressed = (event.target as HTMLElement).closest("button, a, summary, dialog");
  return event.key === "Enter" && !event.repeat && (!pressed || pressed.matches('.option[aria-pressed="true"]'));
}

/** Moves the page to the start of an element, unless all of it can be seen below whatever is fixed at the top. */
export function bringUp(element: Element) {
  const { top, bottom } = element.getBoundingClientRect();
  if (top < parseFloat(getComputedStyle(element).scrollMarginTop) - 1 || bottom > innerHeight) element.scrollIntoView({ block: "start", behavior: "instant" });
}

/** Shows the top of a question when the visitor goes to another one, and moves the keyboard there. */
export function useStep<T extends HTMLElement>(step: number) {
  const element = useRef<T>(null);
  const before = useRef(step);
  useEffect(() => {
    if (before.current === step) return;
    before.current = step;
    element.current?.focus({ preventScroll: true });
    if (element.current) bringUp(element.current);
  }, [step]);
  return element;
}
