// Dates are stored and passed around as "YYYY-MM-DD" strings. Arithmetic happens
// in UTC so it never shifts across time zones or daylight-saving changes.

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(s: unknown): s is string {
  return typeof s === "string" && ISO.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
}

function toUTC(s: string): Date {
  return new Date(s + "T00:00:00Z");
}

function fromUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// The current date in the server's local time zone.
export function todayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(s: string, n: number): string {
  const d = toUTC(s);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

// Weeks start on Monday.
export function startOfWeek(s: string): string {
  const dow = (toUTC(s).getUTCDay() + 6) % 7;
  return addDays(s, -dow);
}

export function nextWeekStart(today: string): string {
  return addDays(startOfWeek(today), 7);
}

export function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end && out.length < 62; d = addDays(d, 1)) out.push(d);
  return out;
}

export function weekDays(start: string): string[] {
  return daysBetween(start, addDays(start, 6));
}

export function formatDay(s: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  return toUTC(s).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

export function formatRange(start: string, end: string): string {
  const a = formatDay(start, { day: "numeric", month: "short" });
  const b = formatDay(end, { day: "numeric", month: "short", year: "numeric" });
  return `${a} – ${b}`;
}
