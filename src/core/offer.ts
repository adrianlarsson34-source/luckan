/** When the visitor last answered "Later" to having an account: how many times by then, and how many days had been practised. */
export interface Declined {
  times: number;
  days: number;
}
export const NEVER_ASKED: Declined = { times: 0, days: 0 };

/** Days with practice before the question comes back, after the first and the second no. After a third it stays away. */
const REST = [2, 5];

export const mayOffer = ({ times, days }: Declined, practised: number) => times === 0 || (times <= REST.length && practised >= days + REST[times - 1]!);
export const decline = ({ times }: Declined, practised: number): Declined => ({ times: times + 1, days: practised });
