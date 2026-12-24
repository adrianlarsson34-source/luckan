import { QUESTIONS, type Player } from "../core/challenge.ts";

/** A challenge that is being played. */
export interface Run {
  key: string;
  name: string;
  /** Results that were in the link. */
  from: Player[];
  /** For a word the place among the meanings, for MEK the option. */
  picks: (number | null)[];
  part: 0 | 1;
  /** When this part began, or null before it has. */
  started: number | null;
  /** Seconds used in the part before. */
  used: number;
}
export interface Played {
  key: string;
  me: Player;
  players: Player[];
  at: number;
}

export const RUN_KEY = "luckan.duel";
export const PLAYED_KEY = "luckan.duels";

const isPlayer = (player: Player) =>
  typeof player?.name === "string" && typeof player.seconds === "number" && Array.isArray(player.right) && player.right.length === QUESTIONS;
export const isRun = (run: Run | null) =>
  run === null ||
  (typeof run.key === "string" && typeof run.name === "string" && typeof run.used === "number" && (run.part === 0 || run.part === 1) &&
    (run.started === null || typeof run.started === "number") &&
    Array.isArray(run.picks) && run.picks.length === QUESTIONS && run.picks.every((pick) => pick === null || typeof pick === "number") &&
    Array.isArray(run.from) && run.from.every(isPlayer));
export const isPlayed = (list: Played[]) =>
  Array.isArray(list) && list.every((one) => typeof one?.key === "string" && typeof one.at === "number" && isPlayer(one.me) && Array.isArray(one.players) && one.players.every(isPlayer));

/** The part of the address after the page name: the challenge itself. */
export const duelCode = () => location.hash.split("/")[1] ?? "";
