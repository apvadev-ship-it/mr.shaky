const MIN_NOTICE_MS = 30 * 60_000;

/**
 * True when the pickup leaves at least 30 minutes of notice.
 * The store works in Colombia time (UTC-5, no daylight saving), but the server runs
 * in UTC, so the offset must be explicit. Malformed dates are rejected too.
 */
export function hasPickupNotice(date: unknown, time: unknown, now = Date.now()): boolean {
  if (typeof date !== "string" || typeof time !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return false;
  const pickup = Date.parse(`${date}T${time}:00-05:00`);
  return !Number.isNaN(pickup) && pickup >= now + MIN_NOTICE_MS;
}
