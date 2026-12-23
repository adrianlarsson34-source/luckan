/** Shown while a part of the site is fetched. It waits a moment before it appears, so that a fast connection never shows it. */
export const Loading = () => (
  <p className="page loading" role="status"><span aria-hidden="true"><i /><i /><i /></span>Hämtar sidan</p>
);
