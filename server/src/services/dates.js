const IST_OFFSET_MS = 5.5 * 3600 * 1000;

/** Calendar day in Bengaluru, as YYYY-MM-DD. */
export const istDay = (offsetDays = 0) =>
  new Date(Date.now() + IST_OFFSET_MS + offsetDays * 86400000).toISOString().slice(0, 10);
