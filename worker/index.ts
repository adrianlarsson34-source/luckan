import { tidyName, tidyRemark, weekSeconds } from "../src/core/board.ts";
import { networkOf } from "../src/core/network.ts";
import type { SyncAnswer } from "../src/core/sync.ts";
import { periodsOf, swedishDay } from "../src/core/visits.ts";
import type { Remark } from "./board.ts";
import { type Count, digest, type Env, inEurope, isSyncRequest } from "./objects.ts";

export { Board, Inbox } from "./board.ts";
export { Account, Box, Tally } from "./objects.ts";

const COOKIE = "__Host-luckan";
/** The longest time a browser agrees to. It starts over at every visit. */
const COOKIE_SECONDS = 400 * 24 * 60 * 60;
const LARGEST_BODY = 4_000_000;

const setCookie = (value: string, seconds = COOKIE_SECONDS) => `${COOKIE}=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;
const answer = (body: unknown, status = 200, cookie?: string) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", ...(cookie !== undefined && { "set-cookie": cookie }) } });
const refuse = (error: string, status = 400) => answer({ error }, status);

const boxes = (env: Env) => inEurope(env, env.BOXES);
const accountNamed = (env: Env, name: string) => {
  const eu = inEurope(env, env.ACCOUNTS);
  return eu.get(eu.idFromName(name));
};
const tally = (env: Env) => {
  const eu = inEurope(env, env.TALLY);
  return eu.get(eu.idFromName("all"));
};
const board = (env: Env) => {
  const eu = inEurope(env, env.BOARD);
  return eu.get(eu.idFromName("all"));
};
const inbox = (env: Env) => {
  const eu = inEurope(env, env.INBOX);
  return eu.get(eu.idFromName("all"));
};
const boxWith = (env: Env, id: string) => {
  const eu = boxes(env);
  return eu.get(eu.idFromString(id));
};

/** How many attempts one sender may make in a quarter of an hour. A whole school can share an address, so there is plenty of room. */
const MOST = { box: 600, login: 60, account: 60, owner: 10 } as const;
/** A fingerprint of the address someone writes from. It is never saved. */
const sender = (request: Request) => digest(networkOf(request.headers.get("cf-connecting-ip") ?? ""));
const allow = async (request: Request, env: Env, what: keyof typeof MOST) => inbox(env).allow(what, await sender(request), MOST[what]);

/** The text of a request, or null if it is too long, whatever the sender says about its length. */
async function textOf(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for await (const bytes of request.body) {
    size += bytes.length;
    if (size > LARGEST_BODY) return null;
    text += decoder.decode(bytes, { stream: true });
  }
  return text + decoder.decode();
}

/** The box and key that the cookie holds. */
function visitor(request: Request) {
  const [, id, key] = new RegExp(`(?:^|; )${COOKIE}=([0-9a-f]{64})\\.([0-9a-f]{64})(?:;|$)`).exec(request.headers.get("cookie") ?? "") ?? [];
  return id && key ? { id, key, cookie: `${id}.${key}` } : null;
}

async function newBox(env: Env) {
  const id = boxes(env).newUniqueId().toString();
  const key = (await boxWith(env, id).addKey(true))!;
  return { id, key, cookie: `${id}.${key}` };
}

const NOTHING: SyncAnswer = { box: null, account: null, saved: {}, newer: {} };

async function sync(request: Request, env: Env, ctx: ExecutionContext, body: unknown): Promise<Response> {
  if (!isSyncRequest(body)) return refuse("invalid");
  let who = visitor(request);
  let result = who && (await boxWith(env, who.id).sync(who.key, body));
  if (!result) {
    // Nothing is stored about someone who has only looked at the page.
    if (!body.create) return answer(NOTHING, 200, who ? setCookie("", 0) : undefined);
    if (!(await allow(request, env, "box"))) return refuse("full", 429);
    who = await newBox(env);
    result = (await boxWith(env, who.id).sync(who.key, body))!;
  }
  if (body.changed["luckan.tid"]) ctx.waitUntil(count(env, who!.id));
  if (result.visit) ctx.waitUntil(tally(env).add(result.visit));
  return answer(result.answer, 200, setCookie(who!.cookie));
}

/** Tells the board how long someone has practised this week. */
const count = async (env: Env, id: string) => board(env).report(id, weekSeconds(await boxWith(env, id).times(), swedishDay(Date.now())));

/** The board, after joining, changing name or leaving if that was asked for. */
async function leaders(request: Request, env: Env, body: unknown): Promise<Response> {
  const asked = (body ?? {}) as { join?: unknown; leave?: unknown };
  const who = visitor(request);
  // Only someone with the right key may act for a box.
  const known = who && (asked.join !== undefined || asked.leave) ? (await boxWith(env, who.id).accountOf(who.key)) !== undefined : false;
  if (asked.join !== undefined) {
    if (!who || !known) return refuse("no_box", 409);
    const name = tidyName(asked.join);
    if (!name) return refuse("name");
    if (!(await board(env).join(who.id, name))) return refuse("taken", 409);
    await count(env, who.id);
  } else if (asked.leave && who && known) await board(env).leave(who.id);
  return answer(await board(env).read(who?.id ?? null));
}

async function remark(request: Request, env: Env, body: unknown): Promise<Response> {
  const tidy = tidyRemark(body);
  if (!tidy) return refuse("invalid");
  return (await inbox(env).add(await sender(request), tidy.text, tidy.page)) ? answer({}) : refuse("full", 429);
}

const escaped = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
const STYLE = "body{font:18px/1.5 system-ui;margin:40px auto;max-width:640px;padding:0 20px;color:#16312a;background:#f6f3ea}li{list-style:none;padding:16px 0;border-top:1px solid #0002}ul{padding:0}p{margin:0 0 6px;white-space:pre-wrap;overflow-wrap:anywhere}small{color:#53635c;display:block}button,input{font:inherit;padding:6px 14px}";

const TOO_MANY = "För många försök. Vänta en kvart.";
/** Asks for the password from the settings of the server. Returns null for the one who runs the site, and otherwise what to answer. */
async function stopOthers(request: Request, env: Env): Promise<Response | null> {
  const plain = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" };
  const locked = () => new Response("Fel lösenord.", { status: 401, headers: { ...plain, "www-authenticate": 'Basic realm="Luckan"' } });
  const [, given] = /^Basic (.+)$/.exec(request.headers.get("authorization") ?? "") ?? [];
  if (!env.INBOX_PASSWORD) return refuse("not_found", 404);
  if (!given) return locked();
  // Counted before the password is looked at, so that not even the right one works for someone who has guessed too often.
  if (!(await allow(request, env, "owner"))) return new Response(TOO_MANY, { status: 429, headers: plain });
  let password = "";
  try {
    password = atob(given).split(":").slice(1).join(":");
  } catch {
    // Counts as a wrong one.
  }
  // Fingerprints take equally long to compare whatever was typed.
  if ((await digest(password)) !== (await digest(env.INBOX_PASSWORD))) return locked();
  await inbox(env).forgive("owner", await sender(request));
  return null;
}

const PAGE = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };

/** What visitors have written, and a way to take away a name from the board. */
async function remarks(request: Request, env: Env): Promise<Response> {
  if (request.method === "POST") {
    if (request.headers.get("origin") !== new URL(request.url).origin) return refuse("origin", 403);
    const form = await request.formData();
    if (form.get("id")) await inbox(env).remove(Number(form.get("id")));
    if (form.get("name")) await board(env).removeName(String(form.get("name")));
    return new Response(null, { status: 303, headers: { location: "/inkorg" } });
  }
  const list = (await inbox(env).read()) as Remark[];
  const { top } = await board(env).read(null);
  const page = `<!DOCTYPE html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Fel och tips | Luckan</title><style>${STYLE}</style>
<h1>Fel och tips</h1><ul>${list.map(({ id, at, text, page }) => `<li><p>${escaped(text)}</p><small>${escaped(page)}</small><small>${new Date(at).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm" })}</small><form method="post"><button name="id" value="${id}">Ta bort</button></form>`).join("") || "<li>Inget än."}</ul>
<h2>Namn på topplistan</h2><ul>${top.map(({ name }) => `<li><form method="post">${escaped(name)} <button name="name" value="${escaped(name)}">Ta bort</button></form>`).join("") || "<li>Ingen än."}</ul></html>`;
  return new Response(page, { headers: PAGE });
}

/** The name and the stretched password from a form. */
function credentials(body: unknown) {
  const { name, password } = (body ?? {}) as { name?: unknown; password?: unknown };
  if (typeof name !== "string" || typeof password !== "string") return null;
  const tidy = name.trim().normalize("NFC").toLowerCase();
  return tidy.length >= 3 && tidy.length <= 60 && /^[0-9a-f]{64}$/.test(password) ? { name: tidy, password } : null;
}

async function register(request: Request, env: Env, body: unknown): Promise<Response> {
  const wanted = credentials(body);
  if (!wanted) return refuse("invalid");
  const who = visitor(request);
  const account = who && (await boxWith(env, who.id).accountOf(who.key));
  if (!who || account === undefined) return refuse("no_box", 409);
  // Someone who already has an account can only change the password.
  if (account !== null && account !== wanted.name) return refuse("has_account", 409);
  if (!(await allow(request, env, "account"))) return refuse("locked", 429);
  if (!(await accountNamed(env, wanted.name).claim(who.id, wanted.password))) return refuse("taken", 409);
  if (!(await boxWith(env, who.id).setAccount(wanted.name))) {
    // Another account was made for the same box at the same moment, so this name is let go.
    await accountNamed(env, wanted.name).destroy();
    return refuse("has_account", 409);
  }
  // A new password is no help if someone else is still logged in.
  if (account !== null) await boxWith(env, who.id).removeOtherKeys(who.key);
  return answer({ account: wanted.name });
}

async function login(request: Request, env: Env, body: unknown): Promise<Response> {
  const given = credentials(body);
  if (!given) return refuse("wrong", 401);
  if (!(await allow(request, env, "login"))) return refuse("locked", 429);
  const found = await accountNamed(env, given.name).open(given.password);
  if (found === "locked") return refuse("locked", 429);
  if (found === "wrong") return refuse("wrong", 401);
  const key = await boxWith(env, found.box).addKey(false);
  if (!key) return refuse("wrong", 401);
  const before = visitor(request);
  if (before && before.id !== found.box && (await boxWith(env, before.id).accountOf(before.key)) === null) {
    // The browser joins what it has with the account, so its old box is not needed.
    await boxWith(env, before.id).destroy();
  } else if (before) {
    await boxWith(env, before.id).removeKey(before.key);
  }
  return answer({ account: given.name }, 200, setCookie(`${found.box}.${key}`));
}

async function logout(request: Request, env: Env): Promise<Response> {
  const who = visitor(request);
  if (who) await boxWith(env, who.id).removeKey(who.key);
  return answer({}, 200, setCookie("", 0));
}

async function erase(request: Request, env: Env): Promise<Response> {
  const who = visitor(request);
  const account = who && (await boxWith(env, who.id).accountOf(who.key));
  if (who && account !== undefined) {
    if (account) await accountNamed(env, account).destroy();
    await boxWith(env, who.id).destroy();
  }
  return answer({}, 200, setCookie("", 0));
}

const swedish = (number: number) => number.toLocaleString("sv-SE");
const table = (title: string, first: string, rows: (Count & { name: string })[]) =>
  `<h2>${title}</h2><table><tr><th>${first}<th>Övade<th>Återkom</tr>${rows.map(({ name, all, back }) => `<tr><td>${name}<td>${swedish(all)}<td>${swedish(back)}</tr>`).join("")}</table>`;

/** How many have practised, for whoever runs the site. */
async function numbers(env: Env): Promise<Response> {
  const { total, days, weeks, months } = await tally(env).read();
  const month = months.find(({ name }) => name === periodsOf(swedishDay(Date.now())).month) ?? { all: 0, back: 0 };
  const page = `<!DOCTYPE html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Besökare | Luckan</title>
<style>body{font:18px/1.5 system-ui;margin:40px auto;max-width:560px;padding:0 20px;color:#16312a;background:#f6f3ea}h1{font-size:72px;line-height:1;margin:0}h2{margin:40px 0 8px;font-size:20px}table{width:100%;border-collapse:collapse}td,th{padding:10px 0;border-top:1px solid #0002;text-align:right}td:first-child,th:first-child{text-align:left}</style>
<h1>${swedish(month.back)}</h1><p><b>återkommande användare den här månaden.</b> De har övat i månaden och även någon tidigare dag. Totalt har ${swedish(month.all)} övat i månaden och ${swedish(total)} sedan starten.</p>
${table("Per vecka", "Måndag", weeks)}${table("Per månad", "Månad", months)}${table("Per dag", "Dag", days)}
<p>Vi räknar webbläsare, inte personer. Den som övar på både mobil och dator utan att logga in räknas två gånger. De som bara tittar räknas inte.</p></html>`;
  return new Response(page, { headers: PAGE });
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname, origin } = new URL(request.url);
    if (pathname === "/antal" || pathname === "/inkorg") return (await stopOthers(request, env)) ?? (pathname === "/antal" ? numbers(env) : remarks(request, env));
    if (request.method !== "POST") return refuse("not_found", 404);
    // Other sites must not be able to act for a visitor.
    if (request.headers.get("origin") !== origin) return refuse("origin", 403);
    if (Number(request.headers.get("content-length") ?? 0) > LARGEST_BODY) return refuse("too_large", 413);
    const text = await textOf(request);
    if (text === null) return refuse("too_large", 413);
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      // Refused below, where something is needed.
    }
    switch (pathname) {
      case "/api/sync": return sync(request, env, ctx, body);
      case "/api/account": return register(request, env, body);
      case "/api/login": return login(request, env, body);
      case "/api/logout": return logout(request, env);
      case "/api/erase": return erase(request, env);
      case "/api/board": return leaders(request, env, body);
      case "/api/remark": return remark(request, env, body);
      default: return refuse("not_found", 404);
    }
  },
} satisfies ExportedHandler<Env>;
