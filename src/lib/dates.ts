/**
 * The user's own calendar day as YYYY-MM-DD, in their local time zone.
 * (toISOString() gives the UTC day, which rolls over at 7 PM Eastern and made
 * evening plans jump to "tomorrow".)
 */
export const toDateKey = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
