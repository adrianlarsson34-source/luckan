// Keeps a copy of the site, so that it opens without a connection. Each version of the site gets a copy of its own,
// and a new copy takes over when no page uses the old one. With a connection the page itself always comes from the
// server, so nobody is stuck with an old version.
const BUILD = "%BUILD%";
const ENTRY = "%ENTRY%";
const FILES = ["%FILES%"];
const NAME = `luckan-${BUILD}`;
/** After this long the copy is shown instead. */
const PATIENCE = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const page = await fetch("./", { cache: "reload" });
    // Right after a new version the server may still give the old page, which would ask for files that are not here.
    if (!page.ok || !(await page.clone().text()).includes(ENTRY)) throw new Error("The page belongs to another version.");
    const cache = await caches.open(NAME);
    await cache.addAll(FILES);
    await cache.put("./", page);
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith("luckan-") && name !== NAME) await caches.delete(name);
  })());
});

const page = async (request) => {
  const kept = async () => (await caches.open(NAME)).match("./", { ignoreVary: true });
  const fresh = fetch(request);
  fresh.catch(() => {});
  const late = new Promise((done) => setTimeout(done, PATIENCE));
  try {
    return (await Promise.race([fresh, late.then(kept)])) ?? (await fresh);
  } catch {
    return (await kept()) ?? Response.error();
  }
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const home = new URL("./", self.location.href);
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== home.origin) return;
  if (request.mode === "navigate") {
    if (url.pathname === home.pathname) event.respondWith(page(request));
  } else if (url.pathname.startsWith(`${home.pathname}assets/`)) {
    // The names change with the contents, so a copy is never out of date.
    event.respondWith(caches.match(request, { ignoreVary: true }).then((copy) => copy ?? fetch(request)));
  }
});
