import { useSyncExternalStore } from "react";

/** Small synthesised sounds, off until the visitor turns them on. */
const KEY = "luckan.sound";
const listeners = new Set<() => void>();
let context: AudioContext | null = null;
let on = false;
try {
  on = localStorage.getItem(KEY) === "on";
} catch {
  // Storage is blocked: start silent.
}

function tone(frequency: number, start: number, length: number, volume: number, type: OscillatorType = "triangle") {
  context ??= new AudioContext();
  void context.resume();
  const at = context.currentTime + start;
  const oscillator = new OscillatorNode(context, { type, frequency });
  const gain = new GainNode(context, { gain: volume });
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.gain.setValueAtTime(volume, at);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + length);
}

export function play(sound: "land" | "right" | "wrong" | "flip" | "bead" | "snap" | "thud" | "spring", strength = 1) {
  if (!on) return;
  // Tiles land before the first tap, when browsers still hold all sound back.
  if (sound === "land" && context?.state === "running") tone(120 + Math.random() * 90, 0, 0.09, 0.12 * Math.min(1, strength), "sine");
  // The globe is rolled by scrolling, which does not count as a tap either.
  if (sound === "bead" && context?.state === "running") tone(900 + Math.random() * 1500, 0, 0.035, 0.03 * strength, "sine");
  if (sound === "snap") [240, 720].forEach((frequency, i) => tone(frequency, i * 0.018, 0.08, 0.12 - i * 0.05, "sine"));
  if (sound === "thud" && context?.state === "running") [92, 58].forEach((frequency, i) => tone(frequency, i * 0.02, 0.22, 0.3 * strength, "sine"));
  if (sound === "spring") [330, 247, 311, 262, 294].forEach((frequency, i) => tone(frequency, i * 0.075, 0.12, 0.1 / (i + 1)));
  if (sound === "flip") tone(420, 0, 0.06, 0.05);
  if (sound === "right") [523, 659, 784].forEach((frequency, i) => tone(frequency, i * 0.07, 0.35, 0.1));
  if (sound === "wrong") [196, 147].forEach((frequency, i) => tone(frequency, i * 0.11, 0.25, 0.12));
}

export function useSound() {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => on,
  );
  const toggle = () => {
    on = !on;
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {
      // Not saved, but it still applies to this visit.
    }
    listeners.forEach((listener) => listener());
    play("right");
  };
  return [value, toggle] as const;
}
