import { useEffect, useRef } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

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

/** Glides to an element, or goes there at once for those who want less motion. */
export const glideTo = (element: Element | null | undefined, block: ScrollLogicalPosition = "start") => element?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block });

/** Goes to the top of the page at once. */
export const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });

/** Listens to the keyboard as long as something is shown. The shortcuts of the browser are left alone. */
export function useKeys(onKey: (event: KeyboardEvent) => void) {
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey && !event.altKey) onKey(event);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  });
}
