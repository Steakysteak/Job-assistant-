/**
 * Returns the UTC instant of local midnight for `now` in the given IANA time zone.
 * Used for the "sends per day" cap so the day boundary matches the user's clock,
 * even when the server process runs with a different TZ.
 */
export function startOfDayInTimeZone(now: Date, timeZone: string): Date {
  const { year, month, day } = readCalendarDate(now, timeZone);
  const midnightAsIfUtc = Date.UTC(year, month - 1, day);
  const offsetMilliseconds = timeZoneOffsetMilliseconds(new Date(midnightAsIfUtc), timeZone);
  return new Date(midnightAsIfUtc - offsetMilliseconds);
}

/** The configured app time zone, falling back to the machine's own zone. */
export function getAppTimeZone(): string {
  const configured = process.env.APP_TIMEZONE?.trim();
  return configured && isValidTimeZone(configured)
    ? configured
    : Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Year/month/day of `instant` as seen on a wall clock in `timeZone`. */
function readCalendarDate(instant: Date, timeZone: string) {
  const parts = readDateParts(instant, timeZone);
  return { year: parts.year, month: parts.month, day: parts.day };
}

/** How far `timeZone` is ahead of UTC at `instant` (negative when behind). */
function timeZoneOffsetMilliseconds(instant: Date, timeZone: string): number {
  const parts = readDateParts(instant, timeZone);
  const wallClockAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return wallClockAsUtc - instant.getTime();
}

function readDateParts(instant: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const valueOf = (type: Intl.DateTimeFormatPartTypes) =>
    Number(formatter.formatToParts(instant).find((part) => part.type === type)?.value ?? 0);
  return {
    year: valueOf("year"),
    month: valueOf("month"),
    day: valueOf("day"),
    hour: valueOf("hour"),
    minute: valueOf("minute"),
    second: valueOf("second"),
  };
}
