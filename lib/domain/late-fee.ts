/**
 * Late-return surcharge: 50% of the daily rate for each full day past the return
 * date. The return day itself is free.
 *
 * Days are counted on the Nairobi calendar, so the answer does not depend on the
 * server's or the browser's timezone. The client shows this figure and the server
 * charges it, so both must use this one function.
 */
const NAIROBI_TIME_ZONE = "Africa/Nairobi";
const LATE_DAY_MULTIPLIER = 1.5;
const MS_PER_DAY = 86_400_000;

/** A calendar day as YYYY-MM-DD. Date-only strings are used as they are. */
function calendarDay(value: string | Date): string {
  if (typeof value === "string") return value.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NAIROBI_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

function dayNumber(day: string): number {
  const [year, month, date] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date) / MS_PER_DAY;
}

export function lateReturnFee(
  returnDate: string,
  dailyRate: number,
  now: Date = new Date(),
): { daysLate: number; fee: number } {
  const daysLate = Math.max(0, dayNumber(calendarDay(now)) - dayNumber(calendarDay(returnDate)));
  if (daysLate === 0 || !Number.isFinite(dailyRate) || dailyRate <= 0) {
    return { daysLate: 0, fee: 0 };
  }
  return { daysLate, fee: Math.round(daysLate * dailyRate * LATE_DAY_MULTIPLIER) };
}
