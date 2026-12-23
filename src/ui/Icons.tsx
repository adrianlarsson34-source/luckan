/** The pictures on the buttons in the header. */
export const Sun = () => (
  <svg className="icon turns" viewBox="0 0 24 24" aria-hidden="true"><circle className="solid" cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" /></svg>
);

/** A moon with a star beside it. */
export const Moon = () => (
  <svg className="icon turns" viewBox="0 0 24 24" aria-hidden="true"><path className="solid" d="M19.6 15.6A8.6 8.6 0 1 1 9.4 4.2a7 7 0 0 0 10.2 11.4Z" /><path className="solid" strokeWidth="0.8" d="m17.6 2.8 1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z" /></svg>
);

/** A loudspeaker, with a line across it when it is quiet. */
export const Speaker = ({ on }: { on: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path className="solid" d="M3.5 9.4v5.2h3.4l4.6 3.9v-13L6.9 9.4Z" />{on ? <path d="M15 9.2a4 4 0 0 1 0 5.6M17.8 6.4a8 8 0 0 1 0 11.2" /> : <path d="M3.5 3.5l17 17" />}</svg>
);
