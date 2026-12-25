import { mkdirSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestHarness } from "wrangler";
import { merge, pack, SYNCED, unpack } from "../src/core/sync.ts";
import { countVisit, type Visits } from "../src/core/visits.ts";

const SITE = "https://luckan.test";
const realFetch = globalThis.fetch;
/** The real server code in Cloudflare's own simulator. */
const server = createTestHarness({ workers: [{ configPath: "./wrangler.jsonc", vars: { REGION: "", INBOX_PASSWORD: "testord" } }] });
const OWNER = { authorization: `Basic ${btoa("x:testord")}` };
beforeAll(async () => {
  // The settings point at the finished pages, which may not have been built yet.
  mkdirSync("dist", { recursive: true });
  await server.listen();
}, 60_000);
afterAll(() => server.close());
async function ask(path: string, init?: RequestInit) {
  vi.stubGlobal("fetch", realFetch);
  const response = await server.fetch(new URL(path, SITE).href, init as never);
  return response as unknown as Response;
}

/** A browser with its own storage and cookie, running the real code of the page. */
class Browser {
  data: Record<string, string> = {};
  cookie = "";
  offline = false;
  /** Called once, when the server has answered but the page has not heard it yet. */
  answered?: () => void;
  /** What holds the lock that all tabs share. */
  private busy: Promise<unknown> = Promise.resolve();
  sync!: typeof import("../src/ui/sync.ts");
  store!: typeof import("../src/ui/store.ts");

  /** Loads the page anew. */
  async open() {
    this.use();
    vi.resetModules();
    this.sync = await import("../src/ui/sync.ts");
    this.store = await import("../src/ui/store.ts");
    return this;
  }
  use() {
    const { data } = this;
    const methods = {
      getItem: (key: string) => data[key] ?? null,
      setItem: (key: string, value: string) => void (data[key] = value),
      removeItem: (key: string) => void delete data[key],
    };
    vi.stubGlobal("localStorage", new Proxy(data, { get: (_, name: string) => methods[name as keyof typeof methods] ?? data[name] }));
    vi.stubGlobal("navigator", { locks: { request: (_: string, work: () => Promise<unknown>) => (this.busy = this.busy.then(work, work)) } });
    vi.stubGlobal("location", { reload() {} });
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (this.offline) throw new TypeError("offline");
      const response = await ask(url, { method: "POST", body: init.body as string, headers: { ...(init.headers as Record<string, string>), origin: SITE, cookie: this.cookie } });
      this.use();
      const set = response.headers.get("set-cookie");
      if (set) this.cookie = set.includes("Max-Age=0") ? "" : set.split(";")[0]!;
      const { answered } = this;
      this.answered = undefined;
      answered?.();
      return response;
    });
  }
  async save() {
    this.use();
    return this.sync.sync();
  }
  answer(id: string, right: boolean) {
    this.use();
    const { load, save, emptyProgress, recordAnswer } = this.store;
    save("luckan.progress", recordAnswer(load("luckan.progress", emptyProgress), id, right));
  }
  get answers() {
    this.use();
    return this.store.load("luckan.progress", this.store.emptyProgress).answers;
  }
  async enter(path: "account" | "login", name: string, password: string) {
    this.use();
    return this.sync.enter(path, name, password);
  }
  /** What Safari does after a week: storage written by the page goes, the server's cookie stays. */
  forget() {
    for (const key of Object.keys(this.data)) delete this.data[key];
    return this.open();
  }
}

let a: Browser;
beforeEach(async () => {
  a = await new Browser().open();
});

describe("saving on the server", () => {
  it("stores nothing about someone who only looks", async () => {
    expect(await a.save()).toBe(true);
    expect(a.cookie).toBe("");
  });

  it("brings everything back when the browser has thrown it away", async () => {
    a.answer("b001", true);
    a.answer("b002", false);
    expect(await a.save()).toBe(true);
    await a.forget();
    expect(a.answers).toEqual({});
    await a.save();
    expect(Object.keys(a.answers)).toEqual(["b001", "b002"]);
  });

  it("keeps what is done while the server can't be reached", async () => {
    a.answer("b001", true);
    a.offline = true;
    expect(await a.save()).toBe(false);
    a.offline = false;
    expect(await a.save()).toBe(true);
    await a.forget();
    await a.save();
    expect(a.answers).toHaveProperty("b001");
  });

  it("lets a reset stand", async () => {
    a.answer("b001", true);
    await a.save();
    a.store.save("luckan.progress", a.store.emptyProgress);
    await a.save();
    await a.save();
    expect(a.answers).toEqual({});
  });

  it("starts over with what the browser has if the server has lost the box", async () => {
    a.answer("b001", true);
    await a.save();
    a.cookie = "";
    expect(await a.save()).toBe(true);
    await a.forget();
    await a.save();
    expect(a.answers).toHaveProperty("b001");
  });

  it("does not let in a stranger with a made up key", async () => {
    a.answer("b001", true);
    await a.save();
    const b = await new Browser().open();
    b.cookie = `${a.cookie.split(".")[0]}.${"0".repeat(64)}`;
    await b.save();
    expect(b.answers).toEqual({});
  });

  it("refuses other sites and odd requests", async () => {
    const post = (origin: string, body: string) => ask("/api/sync", { method: "POST", body, headers: { origin } });
    expect((await post("https://evil.test", "{}")).status).toBe(403);
    expect((await post(SITE, "{")).status).toBe(400);
    expect((await post(SITE, JSON.stringify({ box: null, create: true, known: {}, changed: { "luckan.other": { rev: 0, value: "1" } } }))).status).toBe(400);
  });
});

describe("accounts", () => {
  it("joins two devices, and keeps joining them", async () => {
    a.answer("b001", true);
    expect(await a.enter("account", "Alva", "hemligt ord")).toBeNull();

    const b = await new Browser().open();
    b.answer("b002", false);
    expect(await b.enter("login", " alva ", "hemligt ord")).toBeNull();
    expect(Object.keys(b.answers).sort()).toEqual(["b001", "b002"]);

    // Both practise before either has saved.
    a.answer("b003", true);
    b.answer("b004", true);
    await b.save();
    await a.save();
    await b.save();
    expect(Object.keys(a.answers).sort()).toEqual(["b001", "b002", "b003", "b004"]);
    expect(b.answers).toEqual(a.answers);
  });

  it("can be made before any practice", async () => {
    expect(await a.enter("account", "tidig", "hemligt ord")).toBeNull();
    expect(a.cookie).not.toBe("");
  });

  it("turns down a taken name, a wrong password and too many guesses", async () => {
    a.answer("b001", true);
    await a.enter("account", "berit", "hemligt ord");
    const b = await new Browser().open();
    expect(await b.enter("account", "Berit", "något annat")).toMatch("upptaget");
    for (let i = 0; i < 7; i++) expect(await b.enter("login", "berit", "fel")).toMatch("stämmer inte");
    expect(await b.enter("login", "berit", "fel")).toMatch("för många");
    expect(await b.enter("login", "berit", "hemligt ord")).toMatch("för många");
    expect(b.answers).toEqual({});
  }, 30_000);

  it("lets someone who is logged in change a forgotten password", async () => {
    a.answer("b001", true);
    await a.enter("account", "cecilia", "gammalt ord");
    expect(await a.enter("account", "cecilia", "nytt ord nu")).toBeNull();
    const b = await new Browser().open();
    expect(await b.enter("login", "cecilia", "gammalt ord")).toMatch("stämmer inte");
    expect(await b.enter("login", "cecilia", "nytt ord nu")).toBeNull();
  });

  it("empties the browser on logout and keeps the account", async () => {
    a.answer("b001", true);
    await a.enter("account", "disa", "hemligt ord");
    a.use();
    expect(await a.sync.leave()).toBeNull();
    expect(a.data).toEqual({});
    await a.open();
    expect(await a.enter("login", "disa", "hemligt ord")).toBeNull();
    expect(a.answers).toHaveProperty("b001");
  });

  it("does not save everything again while it is being erased", async () => {
    a.answer("b001", true);
    await a.enter("account", "frida", "hemligt ord");
    a.answer("b002", true);
    a.use();
    // The timer that saves goes off when the server has forgotten this browser.
    let late: Promise<boolean> | undefined;
    a.answered = () => { late = a.sync.sync(); };
    expect(await a.sync.erase()).toBeNull();
    expect(late).toBeDefined();
    await late;
    expect(a.cookie).toBe("");
    expect(a.data["luckan.progress"]).toBeUndefined();
  });

  it("erases everything", async () => {
    a.answer("b001", true);
    await a.enter("account", "ebba", "hemligt ord");
    a.use();
    expect(await a.sync.erase()).toBeNull();
    expect(a.data).toEqual({});
    await a.open();
    expect(await a.enter("login", "ebba", "hemligt ord")).toMatch("stämmer inte");
    expect(await a.enter("account", "ebba", "ett nytt ord")).toBeNull();
    expect(a.answers).toEqual({});
  });
});

it("counts browsers that have practised, once a day", async () => {
  const total = async () => Number(/och ([\d\s]+) sedan starten/.exec(await (await ask("/antal", { headers: OWNER })).text())![1]!.replace(/\s/g, ""));
  const before = await total();
  a.answer("b001", true);
  await a.save();
  a.answer("b002", true);
  await a.save();
  await vi.waitFor(async () => expect(await total()).toBe(before + 1));
});

describe("protection", () => {
  const call = (path: string, body: unknown, cookie = "", from = "") =>
    ask(`/api/${path}`, { method: "POST", body: JSON.stringify(body), headers: { origin: SITE, "content-type": "application/json", cookie, ...(from && { "cf-connecting-ip": from }) } });
  const EMPTY = { box: null, create: false, known: {}, changed: {} };
  const visit = async (cookie: string) => (await (await call("sync", EMPTY, cookie)).json()) as { box: string | null; account: string | null };
  const join = async () => {
    const response = await call("sync", { ...EMPTY, create: true });
    return { cookie: response.headers.get("set-cookie")!.split(";")[0]!, box: ((await response.json()) as { box: string }).box };
  };
  const print = (sign: string) => sign.repeat(64);

  it("shows the numbers and the remarks only to the owner, and stops guesses", async () => {
    for (const path of ["/antal", "/inkorg"]) {
      expect((await ask(path)).status).toBe(401);
      expect((await ask(path, { headers: OWNER })).status).toBe(200);
    }
    const guess = () => ask("/inkorg", { headers: { authorization: `Basic ${btoa("x:fel")}`, "cf-connecting-ip": "192.0.2.1" } });
    const answers = [];
    for (let i = 0; i < 12; i++) answers.push((await guess()).status);
    expect(answers).toEqual([...Array<number>(10).fill(401), 429, 429]);
    // Otherwise the guessing could go on until the right one opens the page.
    expect((await ask("/inkorg", { headers: { ...OWNER, "cf-connecting-ip": "192.0.2.1" } })).status).toBe(429);
    for (let i = 0; i < 12; i++) expect((await ask("/inkorg", { headers: { ...OWNER, "cf-connecting-ip": "192.0.2.4" } })).status).toBe(200);
  });

  it("stops someone who tries many names from the same place, but nobody else", async () => {
    const attempt = (i: number, from: string) => call("login", { name: `namn${i}`, password: print("a") }, "", from).then(({ status }) => status);
    const answers = await Promise.all(Array.from({ length: 70 }, (_, i) => attempt(i, "192.0.2.2")));
    expect(answers.filter((status) => status === 429)).toHaveLength(10);
    expect(await attempt(99, "192.0.2.3")).toBe(401);
    // One connection has any number of IPv6 addresses.
    const moving = await Promise.all(Array.from({ length: 70 }, (_, i) => attempt(i, `2001:db8:1:2::${i + 1}`)));
    expect(moving.filter((status) => status === 429)).toHaveLength(10);
  });

  it("logs out other browsers when the password is changed", async () => {
    const { cookie } = await join();
    await call("account", { name: "vera", password: print("a") }, cookie);
    const other = (await call("login", { name: "vera", password: print("a") })).headers.get("set-cookie")!.split(";")[0]!;
    expect((await visit(other)).account).toBe("vera");
    await call("account", { name: "vera", password: print("b") }, cookie);
    expect((await visit(other)).box).toBeNull();
    expect((await visit(cookie)).account).toBe("vera");
  });

  it("refuses more than one visitor needs, and texts that are too long", async () => {
    const { cookie, box } = await join();
    const put = async (key: string) => ((await (await call("sync", { ...EMPTY, box, changed: { [key]: { rev: 0, value: "x".repeat(1_400_000) } } }, cookie)).json()) as { saved: object }).saved;
    expect(await put("luckan.progress")).toEqual({ "luckan.progress": 1 });
    expect(await put("luckan.memory")).toEqual({ "luckan.memory": 1 });
    expect(await put("luckan.dagar")).toEqual({});
    expect((await call("sync", "x".repeat(4_100_000), cookie)).status).toBe(413);
  });

  it("does not open a packed text that grows without end", async () => {
    a.use();
    const bomb = await pack(" ".repeat(3_000_000));
    expect(bomb.length).toBeLessThan(10_000);
    await expect(unpack(bomb, 100_000)).rejects.toThrow(RangeError);
  });

  it("does not give away a name again that the owner has taken from the board", async () => {
    const [one, two] = [await join(), await join()];
    expect((await call("board", { join: "Olämplig" }, one.cookie)).status).toBe(200);
    await ask("/inkorg", { method: "POST", body: "name=Ol%C3%A4mplig", headers: { ...OWNER, origin: SITE, "content-type": "application/x-www-form-urlencoded" } });
    expect((await call("board", { join: "olämplig" }, two.cookie)).status).toBe(409);
  });

  it("does nothing for other sites", async () => {
    const { cookie } = await join();
    expect((await ask("/api/erase", { method: "POST", body: "{}", headers: { origin: "https://example.com", cookie } })).status).toBe(403);
    expect((await visit(cookie)).box).not.toBeNull();
  });
});

it("leaves out only rounds that are under way and what is about this browser", () => {
  const local = Object.keys(a.store.KNOWN).filter((key) => !(SYNCED as readonly string[]).includes(key));
  expect(local.sort()).toEqual(["luckan.duel", "luckan.exam", "luckan.felomgang", "luckan.forlangd-tid", "luckan.helprov", "luckan.hemskarm", "luckan.kvantpass", "luckan.lasning", "luckan.ord-stilla", "luckan.ordround", "luckan.practice", "luckan.provpass-pagar", "luckan.raknerunda", "luckan.tema", "luckan.valkommen"]);
  expect(SYNCED.every((key) => key in a.store.KNOWN)).toBe(true);
});

it("counts who comes back, once per week and month", () => {
  let visits: Visits = { day: null };
  const practise = (day: string) => {
    const counted = countVisit(visits, day);
    if (!counted) return null;
    visits = counted.after;
    const { day: _, ...flags } = counted.visit;
    return Object.entries(flags).filter(([, on]) => on).map(([name]) => name);
  };
  expect(practise("2026-12-22")).toEqual(["isNew", "week", "month"]);
  expect(practise("2026-12-22")).toBeNull();
  expect(practise("2026-12-23")).toEqual(["weekBack", "monthBack"]);
  expect(practise("2026-12-27")).toEqual([]);
  expect(practise("2026-12-28")).toEqual(["week", "weekBack"]);
  expect(practise("2027-01-01")).toEqual(["month", "monthBack"]);
});

it("packs a deck with every word, and unpacks it unchanged", async () => {
  a.use();
  const { review, Rating } = await import("../src/core/memory.ts");
  const words = (await import("../src/data/words.json")).default as { word: string }[];
  const deck = {};
  words.forEach(({ word }, i) => {
    const start = Date.UTC(2026, 11, 1) + i * 61_234;
    let one = {};
    for (let time = 0; time < 3; time++) one = review(one, word, i % 3 ? Rating.Good : Rating.Hard, start + time * 90_000_000);
    Object.assign(deck, one);
  });
  const text = JSON.stringify(deck);
  const packed = await pack(text);
  expect(packed.length).toBeLessThan(text.length / 2);
  expect(await unpack(packed)).toBe(text);
});

describe("merge", () => {
  it("keeps the latest repetition of each word", () => {
    const seen = (last_review: number) => ({ last_review });
    expect(merge("luckan.memory", { a: seen(2), b: seen(1) }, { a: seen(1), b: seen(3), c: seen(1) })).toEqual({ a: seen(2), b: seen(3), c: seen(1) });
  });
  it("lists every test once, in order", () => {
    const progress = (...times: number[]) => ({ answers: {}, mine: [], exams: times.map((at) => ({ at })) });
    expect(merge("luckan.progress", progress(1, 3), progress(1, 2))).toEqual(progress(1, 2, 3));
  });
});
