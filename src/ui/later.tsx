import { lazy, type ComponentType } from "react";

/** A page that is fetched when it is opened. A new version of the site may have replaced the file while the page was open. */
export const later = <Props extends object>(fetched: () => Promise<{ default: ComponentType<Props> }>) =>
  lazy(() => fetched().catch(() => ({ default: (_: Props) => <p className="page">Sidan kunde inte öppnas. Ladda om och försök igen.</p> })));
