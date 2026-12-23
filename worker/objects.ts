import { DurableObject } from "cloudflare:workers";
import type { Board, Inbox } from "./board.ts";
import { isSynced, LARGEST_BOX, LONGEST_VALUE, unpack, type Saved, type SyncAnswer, type SyncRequest } from "../src/core/sync.ts";
import { countVisit, periodsOf, swedishDay, type Visit, type Visits } from "../src/core/visits.ts";

const DAY = 24 * 60 * 60 * 1000;
/** Whatever has not been used for this long is deleted. */
export const KEPT_DAYS = 730;
/** Wrong passwords in a row before the account is locked for a while. */
const TRIES = 8;
const LOCKED = 15 * 60 * 1000;
/** Browsers that can be logged in at once. */
const MOST_SESSIONS = 20;

/** Ten years of days fit in this many letters. */
const LONGEST_TIMES = 100_000;

const encoder = new TextEncoder();
export const hex = (bytes: ArrayBuffer | Uint8Array) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
export const randomHex = (bytes = 32) => hex(crypto.getRandomValues(new Uint8Array(bytes)));
export const digest = async (text: string) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));

interface Meta extends Visits {
  /** Name shown to the browser, so that it notices when it has been given another box. */
  tag: string;
  account: string | null;
}

/** Everything one visitor has saved. Only someone with a key to it, kept in a cookie, gets in. */
export class Box extends DurableObject {
  private get meta() {
    return this.ctx.storage.kv.get<Meta>("meta");
  }

  /** Makes a key. The box itself only remembers a fingerprint of it. */
  async addKey(create: boolean): Promise<string | null> {
    if (!this.meta && !create) return null;
    const key = randomHex();
    const print = await digest(key);
    const { kv } = this.ctx.storage;
    if (!this.meta) kv.put("meta", { tag: randomHex(8), account: null, day: null } satisfies Meta);
    const keys = [...kv.list<number>({ prefix: "key:" })].sort((a, b) => a[1] - b[1]);
    for (const [old] of keys.slice(0, Math.max(0, keys.length - MOST_SESSIONS + 1))) kv.delete(old);
    kv.put(`key:${print}`, Date.now());
    return key;
  }

  /** Logs out every other browser. */
  async removeOtherKeys(key: string) {
    const mine = `key:${await digest(key)}`;
    const { kv } = this.ctx.storage;
    for (const [name] of [...kv.list({ prefix: "key:" })]) if (name !== mine) kv.delete(name);
  }

  async removeKey(key: string) {
    this.ctx.storage.kv.delete(`key:${await digest(key)}`);
  }

  private async opens(key: string) {
    const print = await digest(key);
    return this.ctx.storage.kv.get(`key:${print}`) !== undefined && this.meta !== undefined;
  }

  /** The account name, or undefined if the key does not fit. */
  async accountOf(key: string): Promise<string | null | undefined> {
    return (await this.opens(key)) ? this.meta!.account : undefined;
  }

  /** The time practised per day, as the visitor's browser saved it. */
  async times(): Promise<unknown> {
    const saved = this.ctx.storage.kv.get<Saved>("luckan.tid");
    try {
      return saved && JSON.parse(await unpack(saved.value, LONGEST_TIMES));
    } catch {
      return null;
    }
  }

  /** Returns false if the box has another account already, or has been deleted. */
  setAccount(name: string): boolean {
    const { meta } = this;
    if (!meta || (meta.account !== null && meta.account !== name)) return false;
    this.ctx.storage.kv.put("meta", { ...meta, account: name });
    return true;
  }

  /** Saves what has changed and tells what is new. `visit` is there the first time each day. */
  async sync(key: string, { box, known, changed }: SyncRequest): Promise<{ answer: SyncAnswer; visit: Visit | null } | null> {
    if (!(await this.opens(key))) return null;
    const { kv } = this.ctx.storage;
    const meta = this.meta!;
    // Versions from another box mean nothing here.
    const same = box === meta.tag;
    const answer: SyncAnswer = { box: meta.tag, account: meta.account, saved: {}, newer: {} };
    const stored = new Map([...kv.list<Saved>({ prefix: "luckan." })]);

    if (same) {
      let size = [...stored.values()].reduce((sum, { value }) => sum + value.length, 0);
      for (const [name, { rev, value }] of Object.entries(changed)) {
        if (rev !== (stored.get(name)?.rev ?? 0)) continue;
        const after = size - (stored.get(name)?.value.length ?? 0) + value.length;
        if (after > LARGEST_BOX) continue;
        size = after;
        const next = { rev: rev + 1, value };
        kv.put(name, next);
        stored.set(name, next);
        answer.saved[name] = next.rev;
      }
    }
    for (const [name, saved] of stored) {
      if (answer.saved[name] === undefined && (!same || known[name] !== saved.rev)) answer.newer[name] = saved;
    }

    const counted = countVisit(meta, swedishDay(Date.now()));
    if (counted) {
      kv.put("meta", { tag: meta.tag, account: meta.account, ...counted.after } satisfies Meta);
      await this.ctx.storage.setAlarm(Date.now() + KEPT_DAYS * DAY);
    }
    return { answer, visit: counted?.visit ?? null };
  }

  async destroy() {
    const env = this.env as Env;
    const eu = inEurope(env, env.BOARD);
    await eu.get(eu.idFromName("all")).leave(this.ctx.id.toString());
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  /** Runs when nobody has used the box for a long time. */
  override async alarm() {
    const account = this.meta?.account;
    if (account) {
      const eu = inEurope(this.env as Env, (this.env as Env).ACCOUNTS);
      await eu.get(eu.idFromName(account)).destroy();
    }
    await this.destroy();
  }
}

interface Login {
  box: string;
  salt: string;
  print: string;
  wrong: number;
  lockedUntil: number;
}

/** One name with its password. The browser has already stretched the password, so it never arrives as typed. */
export class Account extends DurableObject {
  private get login() {
    return this.ctx.storage.kv.get<Login>("login");
  }

  /** Sets the password. Returns false if the name belongs to another box. */
  async claim(box: string, password: string): Promise<boolean> {
    const salt = randomHex(16);
    const print = await digest(salt + password);
    const login = this.login;
    if (login && login.box !== box) return false;
    this.ctx.storage.kv.put("login", { box, salt, print, wrong: 0, lockedUntil: 0 } satisfies Login);
    return true;
  }

  async open(password: string): Promise<{ box: string } | "wrong" | "locked"> {
    const known = this.login;
    if (!known) return "wrong";
    const print = await digest(known.salt + password);
    // Read again, since other attempts may have been made meanwhile.
    const login = this.login;
    if (!login) return "wrong";
    const now = Date.now();
    if (login.lockedUntil > now) return "locked";
    if (print !== login.print) {
      const wrong = login.wrong + 1;
      this.ctx.storage.kv.put("login", wrong >= TRIES ? { ...login, wrong: 0, lockedUntil: now + LOCKED } : { ...login, wrong });
      return wrong >= TRIES ? "locked" : "wrong";
    }
    if (login.wrong) this.ctx.storage.kv.put("login", { ...login, wrong: 0 });
    return { box: login.box };
  }

  async destroy() {
    await this.ctx.storage.deleteAll();
  }
}

export interface Count {
  /** Browsers that have practised. */
  all: number;
  /** Those that had also practised on an earlier day. */
  back: number;
}

/** Counts visitors per day, week and month. It never learns who they are. */
export class Tally extends DurableObject {
  private count(name: string, all: boolean, back: boolean) {
    if (!all && !back) return;
    const { kv } = this.ctx.storage;
    const count = kv.get<Count>(name) ?? { all: 0, back: 0 };
    kv.put(name, { all: count.all + (all ? 1 : 0), back: count.back + (back ? 1 : 0) });
  }

  add({ day, isNew, week, month, weekBack, monthBack }: Visit) {
    const periods = periodsOf(day);
    this.count(`day:${day}`, true, !isNew);
    this.count(`week:${periods.week}`, week, weekBack);
    this.count(`month:${periods.month}`, month, monthBack);
    if (isNew) this.ctx.storage.kv.put("total", this.total + 1);
  }

  private get total() {
    return this.ctx.storage.kv.get<number>("total") ?? 0;
  }

  private latest(kind: string, limit: number) {
    return [...this.ctx.storage.kv.list<Count>({ prefix: `${kind}:`, reverse: true, limit })].map(([name, count]) => ({ name: name.slice(kind.length + 1), ...count }));
  }

  read() {
    return { total: this.total, days: this.latest("day", 14), weeks: this.latest("week", 12), months: this.latest("month", 12) };
  }
}

export interface Env {
  /** "eu", or empty in the simulator on a developer's computer, which has no regions. */
  REGION: string;
  ASSETS: Fetcher;
  BOXES: DurableObjectNamespace<Box>;
  ACCOUNTS: DurableObjectNamespace<Account>;
  TALLY: DurableObjectNamespace<Tally>;
  BOARD: DurableObjectNamespace<Board>;
  INBOX: DurableObjectNamespace<Inbox>;
  /** The password to the page with remarks. Without it nobody can open the page. */
  INBOX_PASSWORD?: string;
}

/** All data is kept within the EU. */
export const inEurope = <T extends Rpc.DurableObjectBranded>(env: Env, objects: DurableObjectNamespace<T>) => (env.REGION === "eu" ? objects.jurisdiction("eu") : objects);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isRev = (rev: unknown) => Number.isSafeInteger(rev) && (rev as number) >= 0;

export function isSyncRequest(body: unknown): body is SyncRequest {
  if (!isObject(body) || !isObject(body.known) || !isObject(body.changed)) return false;
  return (body.box === null || typeof body.box === "string") &&
    typeof body.create === "boolean" &&
    Object.values(body.known).every(isRev) &&
    Object.entries(body.changed).every(([key, saved]) =>
      isSynced(key) && isObject(saved) && isRev(saved.rev) && typeof saved.value === "string" && saved.value.length <= LONGEST_VALUE);
}
