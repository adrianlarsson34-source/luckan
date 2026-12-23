import { DurableObject } from "cloudflare:workers";
import { believable, LISTED, type BoardAnswer, type BoardRow } from "../src/core/board.ts";
import { periodsOf, swedishDay } from "../src/core/visits.ts";

const DAY = 24 * 60 * 60 * 1000;
interface Member { name: string; week: string; seconds: number; at: number }

/** Who has practised most this week, among those who have chosen a name to be shown with. Everyone starts from zero on Monday. */
export class Board extends DurableObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, name TEXT NOT NULL, plain TEXT NOT NULL UNIQUE, week TEXT NOT NULL, seconds INTEGER NOT NULL, at INTEGER NOT NULL)`);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS banned (plain TEXT PRIMARY KEY)`);
    ctx.storage.sql.exec(`CREATE INDEX IF NOT EXISTS best ON members (week, seconds)`);
  }

  private member(id: string) {
    return this.ctx.storage.sql.exec<Member & Record<string, SqlStorageValue>>("SELECT name, week, seconds, at FROM members WHERE id = ?", id).toArray()[0];
  }

  /** Joins, or changes the name. Returns false if someone else has the name. */
  join(id: string, name: string): boolean {
    const { sql } = this.ctx.storage;
    const plain = name.toLowerCase();
    const taken = sql.exec("SELECT id FROM members WHERE plain = ? AND id <> ? UNION ALL SELECT plain FROM banned WHERE plain = ?", plain, id, plain).toArray().length > 0;
    if (taken) return false;
    const now = Date.now();
    // The clock starts on Monday, so that what was practised before joining counts too.
    const week = periodsOf(swedishDay(now)).week;
    sql.exec("INSERT INTO members (id, name, plain, week, seconds, at) VALUES (?, ?, ?, ?, 0, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, plain = excluded.plain",
      id, name, plain, week, Date.parse(`${week}T00:00:00Z`) - DAY / 12);
    return true;
  }

  leave(id: string) {
    this.ctx.storage.sql.exec("DELETE FROM members WHERE id = ?", id);
  }

  /** Takes in how long someone has practised this week. */
  report(id: string, claimed: number) {
    const member = this.member(id);
    if (!member) return;
    const now = Date.now();
    const { week } = periodsOf(swedishDay(now));
    const same = member.week === week;
    const before = same ? member.seconds : 0;
    const seconds = believable(claimed, before, same ? member.at : Date.parse(`${week}T00:00:00Z`) - DAY / 12, now);
    if (same && seconds === before) return;
    this.ctx.storage.sql.exec("UPDATE members SET week = ?, seconds = ?, at = ? WHERE id = ?", week, seconds, now, id);
  }

  read(id: string | null): BoardAnswer {
    const { sql } = this.ctx.storage;
    const { week } = periodsOf(swedishDay(Date.now()));
    const top = sql.exec<BoardRow & Record<string, SqlStorageValue>>("SELECT name, seconds FROM members WHERE week = ? AND seconds >= 60 ORDER BY seconds DESC, at LIMIT ?", week, LISTED).toArray();
    const member = id ? this.member(id) : undefined;
    const seconds = member?.week === week ? member.seconds : 0;
    const ahead = member && seconds >= 60 ? (sql.exec<{ count: number }>("SELECT COUNT(*) AS count FROM members WHERE week = ? AND seconds > ?", week, seconds).one().count) : null;
    return { top, me: member ? { name: member.name, seconds, place: ahead === null ? null : ahead + 1 } : null };
  }

  /** For whoever runs the site, to take away a name that doesn't belong there. Nobody can take it again. */
  removeName(name: string) {
    this.ctx.storage.sql.exec("DELETE FROM members WHERE plain = ?", name.toLowerCase());
    this.ctx.storage.sql.exec("INSERT OR IGNORE INTO banned (plain) VALUES (?)", name.toLowerCase());
  }
}

/** The latest remarks are kept, and no more than this each day are taken in. */
const MOST_KEPT = 2000;
const MOST_PER_DAY = 300;
const MOST_EACH = 20;
/** Remarks are deleted after this long. */
export const REMARK_DAYS = 365;
/** Attempts are counted over this long. */
const SPELL = 15 * 60 * 1000;

export interface Remark { id: number; at: number; text: string; page: string }

/** What visitors write about errors and ideas. Only whoever runs the site can read it. */
export class Inbox extends DurableObject {
  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS remarks (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, text TEXT NOT NULL, page TEXT NOT NULL)`);
  }

  /** `from` only lives in memory, to stop someone who sends too much. */
  private sent = new Map<string, number>();
  private day = "";
  private forget(now: number) {
    if (this.day !== swedishDay(now)) [this.day, this.sent] = [swedishDay(now), new Map()];
  }

  add(from: string, text: string, page: string): boolean {
    const { sql } = this.ctx.storage;
    const now = Date.now();
    this.forget(now);
    const mine = this.sent.get(from) ?? 0;
    const today = sql.exec<{ count: number }>("SELECT COUNT(*) AS count FROM remarks WHERE at > ?", now - DAY).one().count;
    if (mine >= MOST_EACH || today >= MOST_PER_DAY) return false;
    this.sent.set(from, mine + 1);
    sql.exec("INSERT INTO remarks (at, text, page) VALUES (?, ?, ?)", now, text, page);
    sql.exec("DELETE FROM remarks WHERE id <= (SELECT MAX(id) FROM remarks) - ?", MOST_KEPT);
    this.tidy();
    return true;
  }

  /** Deletes what is too old, and wakes up again when the next one will be. */
  private tidy() {
    const { sql } = this.ctx.storage;
    sql.exec("DELETE FROM remarks WHERE at <= ?", Date.now() - REMARK_DAYS * DAY);
    const { oldest } = sql.exec<{ oldest: number | null }>("SELECT MIN(at) AS oldest FROM remarks").one();
    if (oldest !== null) void this.ctx.storage.setAlarm(oldest + REMARK_DAYS * DAY);
  }

  override alarm() {
    this.tidy();
  }

  /** Also only in memory: how often each sender has tried something lately. */
  private tries = new Map<string, number>();
  private spell = 0;

  /** Counts an attempt. Returns false when there have been too many from the same sender. */
  allow(what: string, from: string, most: number): boolean {
    this.forget(Date.now());
    const spell = Math.floor(Date.now() / SPELL);
    if (this.spell !== spell) [this.spell, this.tries] = [spell, new Map()];
    const key = `${what} ${from}`;
    const count = this.tries.get(key) ?? 0;
    if (count >= most) return false;
    this.tries.set(key, count + 1);
    return true;
  }

  /** Starts the count over, for someone who turned out to know the password. */
  forgive(what: string, from: string) {
    this.tries.delete(`${what} ${from}`);
  }

  read(): Remark[] {
    this.tidy();
    return this.ctx.storage.sql.exec<Remark & Record<string, SqlStorageValue>>("SELECT id, at, text, page FROM remarks ORDER BY id DESC LIMIT 500").toArray();
  }

  remove(id: number) {
    this.ctx.storage.sql.exec("DELETE FROM remarks WHERE id = ?", id);
  }
}
