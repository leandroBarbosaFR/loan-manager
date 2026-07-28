/**
 * Formatting helpers. Money is stored as numeric in Postgres and read as
 * `number` here. The app uses BRL by default — change `CURRENCY`/`LOCALE`
 * if you lend in another currency.
 */

export const LOCALE = "pt-BR";
export const CURRENCY = "BRL";
/** Fixed display timezone — the app is single-region (Brazil), and pinning
 * this explicitly keeps displayed clock times correct regardless of what
 * timezone the server process itself happens to run in. */
export const TIMEZONE = "America/Sao_Paulo";

const currencyFormatter = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: CURRENCY,
});

export function formatMoney(value: number | null | undefined): string {
  return currencyFormatter.format(value ?? 0);
}

const percentFormatter = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Formats a ratio (e.g. `0.125`) as a percentage string (`"12,5%"`). */
export function formatPercent(ratio: number | null | undefined): string {
  return percentFormatter.format(ratio ?? 0);
}

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/** Formats an ISO date (`YYYY-MM-DD`) or timestamp without timezone drift. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  // Treat date-only strings as local calendar dates (no TZ shift).
  const iso = value.length === 10 ? `${value}T00:00:00` : value;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Formats an ISO timestamp (date + time), e.g. for `created_at` columns. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

const brtDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * The `YYYY-MM-DD` calendar date of an ISO timestamp, as seen in
 * `TIMEZONE` — regardless of what timezone the server process runs in.
 * Used to bucket timestamps (like `created_at`) into calendar day/week/
 * month/year without the ambient-TZ trap `formatDateTime` had.
 */
export function toBrtDate(isoTimestamp: string): string {
  return brtDateFormatter.format(new Date(isoTimestamp));
}

/** The Monday of the calendar week containing `isoDate`. */
export function startOfWeek(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const weekday = new Date(y, m - 1, d).getDay(); // 0 = Sunday .. 6 = Saturday
  const diffToMonday = weekday === 0 ? 6 : weekday - 1;
  return addDays(isoDate, -diffToMonday);
}

/** The 1st day of the calendar month containing `isoDate`. */
export function startOfMonth(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

/** January 1st of the calendar year containing `isoDate`. */
export function startOfYear(isoDate: string): string {
  return `${isoDate.slice(0, 4)}-01-01`;
}

/** Today's calendar date as `YYYY-MM-DD`. */
export function today(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Adds whole days to a `YYYY-MM-DD` date. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const base = new Date(y, m - 1, d + days);
  const yy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(base.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Whole days from `fromIso` to `toIso` (negative if `toIso` is earlier). */
export function daysBetween(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86_400_000);
}

/** Advances a date by `n` rental periods (daily / weekly / monthly). */
export function addPeriod(
  isoDate: string,
  period: "daily" | "weekly" | "monthly",
  n: number,
): string {
  if (period === "monthly") return addMonths(isoDate, n);
  return addDays(isoDate, period === "weekly" ? n * 7 : n);
}

/** Adds whole months to a `YYYY-MM-DD` date, clamping the day. */
export function addMonths(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const base = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const day = Math.min(d, lastDay);
  const yy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}
