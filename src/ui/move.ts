import { pack, unpack } from "../core/sync.ts";
import { backup, restore } from "./store.ts";

/** Where the site was before it could save on a server. Links and home screens may still point there. */
const OLD = "https://adrianlarsson34-source.github.io";
const NEW = "https://luckan.axiomenn.workers.dev/";
const MARK = "#flytta/";
/** Browsers cut off longer addresses. Then the visitor still comes to the new page, but starts over there. */
const LONGEST = 1_500_000;

/**
 * Sends a visitor from the old address to the new one, with everything they have saved. It travels after the
 * hash, a part of the address that browsers never send to a server. Returns true if the page is being left.
 */
export async function moveOut(): Promise<boolean> {
  if (location.origin !== OLD || !navigator.onLine) return false;
  const saved = backup();
  const load = saved === "{}" ? "" : encodeURIComponent(await pack(saved).catch(() => ""));
  const goal = location.hash.slice(1);
  location.replace(NEW + (load && load.length < LONGEST ? `${MARK}${load}/${goal}` : goal && `#${goal}`));
  return true;
}

/** Takes care of what someone brought from the old address. Must run before anything is read from what is saved here. */
export async function moveIn(): Promise<void> {
  if (!location.hash.startsWith(MARK)) return;
  const [load = "", ...goal] = location.hash.slice(MARK.length).split("/");
  history.replaceState(null, "", `${location.pathname}${location.search}${goal.join("/") && `#${goal.join("/")}`}`);
  // Only from the old page, so that nobody can make a link that puts things among what others have saved.
  if (!document.referrer.startsWith(`${OLD}/`)) return;
  try {
    restore(await unpack(decodeURIComponent(load)));
  } catch {
    // Not readable: the page starts as for anyone else.
  }
}
