import type { SyncAnswer } from "../src/core/sync.ts";
import { periodsOf, swedishDay } from "../src/core/visits.ts";
import { type Count, type Env, inEurope, isSyncRequest } from "./objects.ts";

export { Account, Box, Tally } from "./objects.ts";

const COOKIE = "__Host-luckan";
/** The longest time a browser agrees to. It starts over at every visit. */
const COOKIE_SECONDS = 400 * 24 * 60 * 60;
const LARGEST_BODY = 4_000_000;

const setCookie = (value: string, seconds = COOKIE_SECONDS) => `${COOKIE}=${value}; Path=/; Max-Age=${seconds}; Secure; HttpOnly; SameSite=Lax`;
const answer = (body: unknown, status = 200, cookie?: string) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...(cookie !== undefined && { "set-cookie": cookie }) } });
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
const boxWith = (env: Env, id: string) => {
  const eu = boxes(env);
  return eu.get(eu.idFromString(id));
};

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
    who = await newBox(env);
    result = (await boxWith(env, who.id).sync(who.key, body))!;
  }
  if (result.visit) ctx.waitUntil(tally(env).add(result.visit));
  return answer(result.answer, 200, setCookie(who!.cookie));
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
  if (!(await accountNamed(env, wanted.name).claim(who.id, wanted.password))) return refuse("taken", 409);
  await boxWith(env, who.id).setAccount(wanted.name);
  return answer({ account: wanted.name });
}

async function login(request: Request, env: Env, body: unknown): Promise<Response> {
  const given = credentials(body);
  if (!given) return refuse("wrong", 401);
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
  return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname, origin } = new URL(request.url);
    if (pathname === "/antal") return numbers(env);
    if (request.method !== "POST") return refuse("not_found", 404);
    // Other sites must not be able to act for a visitor.
    if (request.headers.get("origin") !== origin) return refuse("origin", 403);
    if (Number(request.headers.get("content-length") ?? 0) > LARGEST_BODY) return refuse("too_large", 413);
    const body: unknown = await request.json().catch(() => null);
    switch (pathname) {
      case "/api/sync": return sync(request, env, ctx, body);
      case "/api/account": return register(request, env, body);
      case "/api/login": return login(request, env, body);
      case "/api/logout": return logout(request, env);
      case "/api/erase": return erase(request, env);
      default: return refuse("not_found", 404);
    }
  },
} satisfies ExportedHandler<Env>;
