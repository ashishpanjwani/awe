/// Daily wonders are keyed by date, YYYY-MM-DD. As in the app, "today" is the
/// reader's own local date: a wonder can already be published for a date
/// that's tomorrow here but today further east, and every query that could
/// reach ahead is capped at this key so a runway stays unseen until it lands.

export function localDayKey(date = new Date()): string {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mm}-${dd}`;
}

/// The latest key that is "today" anywhere on Earth (UTC+14). The server
/// can't know a reader's time zone, so this is how far ahead it will render
/// a shared link before calling it unpublished.
export function latestDayKeyAnywhere(now = new Date()): string {
  const ahead = new Date(now.getTime() + 14 * 60 * 60 * 1000);
  return ahead.toISOString().slice(0, 10);
}

/// Parses a day key as a calendar date (no time zone shift), or null.
export function parseDayKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isDayKey(key: string): boolean {
  return parseDayKey(key) !== null;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/// "26 October 2026"
export function longDate(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/// "26 Oct 2026"
export function shortDate(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

/// A story's day as a reader would say it: "Today", "Yesterday", then the
/// date ("12 Dec", with the year only when it isn't this year).
export function relativeDayLabel(key: string, now = new Date()): string {
  if (key === localDayKey(now)) return "Today";
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (key === localDayKey(yesterday)) return "Yesterday";
  const d = parseDayKey(key);
  if (!d) return "";
  const day = `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  return d.getFullYear() === now.getFullYear() ? day : `${day} ${d.getFullYear()}`;
}

/// "October 2026"
export function monthYear(d: Date): string {
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/// "October 26, 2026"
export function usDate(d: Date): string {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/// The day a wonder ran. The date key is the authority; createdAt covers
/// wonders that aren't keyed by date (collection wonders).
export function publishedOn(wonder: { id: string; createdAt: string }): Date {
  return parseDayKey(wonder.id) ?? new Date(wonder.createdAt);
}
