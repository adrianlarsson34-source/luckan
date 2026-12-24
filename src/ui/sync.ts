import { useSyncExternalStore } from "react";
import { merge, pack, SYNCED, unpack, type Saved, type SyncAnswer, type SyncedKey, type SyncRequest } from "../core/sync.ts";
import { readText, subscribe, writeText } from "./store.ts";

/** Only the copy that is published together with worker/ can save on a server. */
export const SYNC = Boolean(import.meta.env.VITE_SYNC);

/** Where someone who already has an account goes. */
export const LOGIN = "#konto/logga-in";

const BASE_KEY = "luckan-sync";
/**
 * Saves this long after the last answer, but at least this often while someone is practising, and always when
 * the page is left. The browser saves every answer at once, so waiting only spares the server's daily limit.
 */
const QUIET = 30_000;
const LONGEST = 120_000;
/** Asks for news from other devices at most this often. */
const PAUSE = 60_000;
/** Browsers refuse to finish larger requests after the page has been closed. */
const KEEPALIVE = 60_000;
/** How long a page without anything saved waits for the server before it is shown. */
const PATIENCE = 1_500;

/** What this browser and the server last agreed on. */
interface Base {
  box: string | null;
  account: string | null;
  keys: Record<string, { rev: number; print: string }>;
}
const NONE: Base = { box: null, account: null, keys: {} };

/** A short fingerprint, enough to see whether a text has changed. */
function printOf(text: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  return `${text.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

let memory: Base = NONE;
function readBase(): Base {
  try {
    const saved = JSON.parse(localStorage.getItem(BASE_KEY) ?? "null") as Base | null;
    return saved && typeof saved.keys === "object" && saved.keys ? saved : NONE;
  } catch {
    return memory;
  }
}
const accountListeners = new Set<() => void>();
function writeBase(base: Base) {
  memory = base;
  try {
    localStorage.setItem(BASE_KEY, JSON.stringify(base));
  } catch {
    // Kept for this visit.
  }
  accountListeners.forEach((listener) => listener());
}

async function send(path: string, body: unknown, last = false): Promise<Response> {
  const text = JSON.stringify(body);
  return fetch(`./api/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: text,
    keepalive: last && new Blob([text]).size < KEEPALIVE,
  });
}

const isDirty = (base: Base, key: string, text: string) => base.keys[key]?.print !== printOf(text);

function compose(base: Base): SyncRequest {
  const request: SyncRequest = { box: base.box, create: false, known: {}, changed: {} };
  for (const key of SYNCED) {
    const text = readText(key);
    // A value that the browser has thrown away is asked for again.
    if (text === null) continue;
    const agreed = base.keys[key];
    if (agreed) request.known[key] = agreed.rev;
    if (isDirty(base, key, text)) request.changed[key] = { rev: agreed?.rev ?? 0, value: text };
  }
  request.create = Object.keys(request.changed).length > 0;
  return request;
}

/** Takes in one value from the server. What has been done here since then is kept. */
function takeIn(base: Base, key: SyncedKey, { rev, value }: Saved) {
  const ours = readText(key);
  const changedHere = ours !== null && ours !== value && isDirty(base, key, ours);
  const joined = changedHere ? JSON.stringify(merge(key, JSON.parse(ours), JSON.parse(value))) : value;
  // A value from a newer version of the page is left alone on the server.
  if (joined !== ours && !writeText(key, joined)) return;
  base.keys[key] = { rev, print: printOf(value) };
}

/** Returns true when this browser and the server have the same. */
async function exchange(last: boolean): Promise<boolean> {
  // A second round is needed for a new visitor, and when both sides had changed.
  for (let round = 0; round < 4; round++) {
    const before = readBase();
    const request = compose(before);
    const changed = Object.fromEntries(await Promise.all(Object.entries(request.changed).map(async ([key, { rev, value }]) => [key, { rev, value: await pack(value) }] as const)));
    const response = await send("sync", { ...request, changed }, last);
    if (!response.ok) return false;
    const answer = (await response.json()) as SyncAnswer;
    for (const saved of Object.values(answer.newer)) saved.value = await unpack(saved.value);
    const base: Base = { box: answer.box, account: answer.account, keys: answer.box === before.box ? { ...before.keys } : {} };
    for (const [key, rev] of Object.entries(answer.saved)) base.keys[key] = { rev, print: printOf(request.changed[key]!.value) };
    for (const key of SYNCED) if (answer.newer[key]) takeIn(base, key, answer.newer[key]);
    writeBase(base);
    if (!Object.keys(compose(base).changed).length) return true;
  }
  return false;
}

/** One at a time, also between tabs. */
const alone = <T>(work: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request("luckan-sync", work) : work());

let asked = 0;
let paused = 0;
export async function sync(last = false): Promise<boolean> {
  asked = Date.now();
  try {
    const done = await alone(() => exchange(last));
    paused = done ? 0 : Date.now() + PAUSE;
    return done;
  } catch {
    // Offline: everything is still in the browser and is sent another time.
    paused = Date.now() + PAUSE;
    return false;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
let waitingSince = 0;
const isWaiting = () => Object.keys(compose(readBase()).changed).length > 0;
function later() {
  const now = Date.now();
  waitingSince ||= now;
  clearTimeout(timer);
  const wait = Math.max(Math.min(QUIET, waitingSince + LONGEST - now), paused - now, 0);
  timer = setTimeout(() => {
    waitingSince = 0;
    if (isWaiting()) void sync();
  }, wait);
}

/** Starts saving on the server. Resolves when the page can be shown. */
export async function startSync(): Promise<void> {
  const empty = readBase().box === null || SYNCED.every((key) => readText(key) === null);
  subscribe(later);
  addEventListener("online", () => void sync());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (isWaiting()) void sync(true);
    } else if (Date.now() - asked > PAUSE) void sync();
  });
  const first = sync();
  // Someone whose browser has thrown everything away should not first see an empty page.
  if (empty) await Promise.race([first, new Promise((done) => setTimeout(done, PATIENCE))]);
}

/** The name the visitor is logged in with, or null. */
export const useAccount = () =>
  useSyncExternalStore(
    (listener) => {
      accountListeners.add(listener);
      addEventListener("storage", listener);
      return () => {
        accountListeners.delete(listener);
        removeEventListener("storage", listener);
      };
    },
    () => readBase().account,
  );

/** Makes the password slow to guess, and keeps the typed one from ever leaving the browser. */
async function stretch(name: string, password: string): Promise<string> {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(password.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  const salt = text.encode(`luckan|${name.trim().normalize("NFC").toLowerCase()}`);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 }, key, 256);
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const PROBLEMS: Record<string, string> = {
  wrong: "Namnet eller lösenordet stämmer inte.",
  locked: "Det blev för många försök. Vänta en kvart och försök igen.",
  taken: "Namnet är upptaget. Välj ett annat.",
  has_account: "Du har redan ett konto.",
};
const NO_ANSWER = "Det gick inte just nu. Försök igen om en stund.";

/** Logs in, or makes an account of what is saved here. Returns what went wrong, or null. */
export async function enter(path: "account" | "login", name: string, password: string): Promise<string | null> {
  try {
    // Everything done here has to be safe before the browser changes box.
    if (!(await sync())) return NO_ANSWER;
    if (path === "account" && readBase().box === null && !(await openBox())) return NO_ANSWER;
    const response = await send(path, { name, password: await stretch(name, password) });
    if (!response.ok) {
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      return PROBLEMS[error ?? ""] ?? NO_ANSWER;
    }
    await sync();
    return null;
  } catch {
    return NO_ANSWER;
  }
}

/** For someone who makes an account before having practised. */
async function openBox() {
  const response = await send("sync", { ...compose(NONE), create: true });
  if (!response.ok) return false;
  const answer = (await response.json()) as SyncAnswer;
  writeBase({ box: answer.box, account: answer.account, keys: {} });
  return true;
}

/**
 * Tells the server, then empties this browser and starts over. Nothing may be saved in between:
 * the server would take it for a new visitor and keep everything once more.
 */
const startOver = (path: "logout" | "erase") =>
  alone(async () => {
    if (!(await send(path, {})).ok) return NO_ANSWER;
    try {
      for (const key of Object.keys(localStorage)) if (key.startsWith("luckan")) localStorage.removeItem(key);
    } catch {
      // Nothing is saved then.
    }
    location.reload();
    return null;
  }).catch(() => NO_ANSWER);

export const leave = async (): Promise<string | null> => ((await sync()) ? startOver("logout") : NO_ANSWER);

/** Deletes everything, here and on the server. */
export const erase = (): Promise<string | null> => startOver("erase");

/** What went wrong, as the server names it, or null when there was no answer. */
export type Refusal = { error: string | null };

/** The board and the remarks. Anything new here is saved first when the board should count it. */
export async function ask<T>(path: "board" | "remark", body: unknown, first = false): Promise<T | Refusal> {
  try {
    if (first && !(await sync())) return { error: null };
    const response = await send(path, body);
    return (await response.json()) as T | Refusal;
  } catch {
    return { error: null };
  }
}
