import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const LEAVE_PLACE = "leave";

/** The way out of an exercise. It is shown at the top of the page, in the same place whatever is practised. */
export function Leave({ to, children }: { /** The page to go back to. What has been answered is kept. */ to?: string; /** A button of its own, when something is lost. */ children?: ReactNode }) {
  const [place, setPlace] = useState<HTMLElement | null>(null);
  useEffect(() => setPlace(document.getElementById(LEAVE_PLACE)), []);
  return place && createPortal(children ?? <a className="leave" href={to}>Avsluta</a>, place);
}
