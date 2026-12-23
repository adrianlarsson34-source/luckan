/** Marks the pages in the history that have been open since the site was loaded. */
const LOAD = Math.random();
let back = false;

const mark = () => history.replaceState({ ...(history.state as object | null), load: LOAD }, "");

mark();
addEventListener("popstate", ({ state }) => {
  back = (state as { load?: number } | null)?.load === LOAD;
  mark();
});

/** Whether the visitor came here with the back button, to a page they left a moment ago, and not through a link. */
export const wentBack = () => back;
