import { useEffect, useRef, useState, type RefObject } from "react";
import { calm } from "./motion.ts";
import type { Pile } from "./pile.ts";
import { play } from "./sound.ts";

export interface Tile {
  word: string;
  kind?: "choice" | "right" | "wrong";
}

/** Words that fall into a pile at the bottom of the nearest positioned parent. */
export function WordPile({ tiles, label, hidden, pressed, pile, onPick, onRelease }: {
  tiles: Tile[];
  label: string;
  /** A tile that is shown somewhere else for the moment. */
  hidden?: number | null;
  pressed?: number | null;
  /** Set to the running simulation. Stays null when the visitor wants less motion. */
  pile?: RefObject<Pile | null>;
  onPick(index: number): void;
  onRelease?(index: number, x: number, y: number): void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"wait" | "still" | "live">(() => (calm() ? "still" : "wait"));
  const release = useRef(onRelease);
  release.current = onRelease;

  useEffect(() => {
    if (calm()) return;
    let made: Pile | null = null;
    let gone = false;
    // The words fall when the visitor gets there.
    let watch: IntersectionObserver | undefined;
    const reached = new Promise<void>((resolve) => {
      watch = new IntersectionObserver(([entry]) => entry!.isIntersecting && resolve(), { threshold: 0.35 });
      watch.observe(stage.current!);
    });
    Promise.all([import("./pile.ts"), document.fonts.ready, reached]).then(
      ([{ createPile }]) => {
        const element = stage.current;
        watch?.disconnect();
        if (gone || !element) return;
        element.classList.add("live");
        made = createPile(element, [...element.querySelectorAll<HTMLElement>("button")], {
          onLand: (strength) => play("land", strength),
          onRelease: (index, x, y) => release.current?.(index, x, y),
        });
        if (pile) pile.current = made;
        setState("live");
      },
      () => !gone && setState("still"),
    );
    return () => {
      gone = true;
      watch?.disconnect();
      made?.destroy();
      if (pile) pile.current = null;
    };
  }, [pile]);

  return (
    <div ref={stage} className={`pile ${state}`} role="group" aria-label={label}>
      {tiles.map(({ word, kind }, i) => (
        <button
          key={word}
          type="button"
          className={kind}
          style={hidden === i ? { visibility: "hidden" } : undefined}
          aria-pressed={pressed === undefined ? undefined : pressed === i}
          onClick={() => onPick(i)}
        >
          {word}
        </button>
      ))}
    </div>
  );
}
