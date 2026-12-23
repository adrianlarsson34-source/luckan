import { beforeEach, describe, expect, it, vi } from "vitest";

/** A stand-in for the browser's storage, which can also refuse to work. */
class FakeStorage {
  data = new Map<string, string>();
  blocked = false;
  getItem(key: string) {
    if (this.blocked) throw new Error("blocked");
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.blocked) throw new Error("blocked");
    this.data.set(key, value);
  }
}

let storage: FakeStorage;
let store: typeof import("../src/ui/store.ts");
beforeEach(async () => {
  storage = new FakeStorage();
  vi.stubGlobal("localStorage", storage);
  vi.resetModules();
  store = await import("../src/ui/store.ts");
});

describe("saved values", () => {
  it("falls back when the saved text is broken or has another form", () => {
    const { load, emptyProgress } = store;
    for (const text of ["{", "null", "[]", "7", '"x"']) {
      storage.data.set("p", text);
      expect(load("p", emptyProgress), text).toEqual(emptyProgress);
    }
    storage.data.set("p", '{"exams":3,"answers":{"b001":{"right":1,"wrong":0,"last":true}}}');
    expect(load("p", emptyProgress)).toEqual({ answers: { b001: { right: 1, wrong: 0, last: true } }, exams: [], mine: [] });
  });

  it("turns down a value that would break the page", () => {
    storage.data.set("m", '{"koncis":{"due":null}}');
    expect(store.load("m", {}, store.isDeck)).toEqual({});
  });

  it("sees what another tab has saved", () => {
    store.save("n", { a: 1 });
    storage.data.set("n", '{"a":1,"b":2}');
    expect(store.load("n", {})).toEqual({ a: 1, b: 2 });
  });

  it("makes a copy that can be read back, also when storage is blocked", () => {
    storage.blocked = true;
    store.save("luckan.dagar", { "2026-12-22": 40 });
    const copy = store.backup();
    storage.blocked = false;
    storage.data.set("luckan.sound", "on");
    expect(JSON.parse(store.backup())).toEqual({ "luckan.dagar": '{"2026-12-22":40}', "luckan.sound": "on" });
    store.forget("luckan.dagar");
    expect(store.restore(copy)).toBe(true);
    expect(storage.data.get("luckan.dagar")).toBe('{"2026-12-22":40}');
  });

  it("joins a copy with what has been practised here", () => {
    const copy = JSON.stringify({ "luckan.dagar": '{"2026-12-21":10,"2026-12-22":5}', "luckan.ordresults": '{"koncis":{"first":true,"last":true}}', "luckan.name": '"Bo"' });
    store.save("luckan.dagar", { "2026-12-22": 40 });
    store.save("luckan.ordresults", { sirlig: { first: false, last: true } });
    storage.data.set("luckan.name", "trasig");
    expect(store.restore(copy)).toBe(true);
    expect(JSON.parse(storage.data.get("luckan.dagar")!)).toEqual({ "2026-12-21": 10, "2026-12-22": 40 });
    expect(Object.keys(JSON.parse(storage.data.get("luckan.ordresults")!)).sort()).toEqual(["koncis", "sirlig"]);
    expect(storage.data.get("luckan.name")).toBe('"Bo"');
  });

  it("keeps values for the visit when storage is blocked", () => {
    storage.blocked = true;
    store.save("n", { a: 1 });
    expect(store.load("n", {})).toEqual({ a: 1 });
  });

  it("gives the same object back while nothing has changed", () => {
    storage.data.set("n", '{"a":1}');
    expect(store.load("n", {})).toBe(store.load("n", {}));
  });
});
