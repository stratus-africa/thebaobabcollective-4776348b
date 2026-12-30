import { ALL_STATUSES, isHandled, toStatus, type EnquiryStatus } from "@/lib/enquiry-workflow";

export type EnquiryRow = { created_at: string; status: string; handled_at: string | null };

export const REPORT_RANGES = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom range" },
] as const;
export type ReportRange = (typeof REPORT_RANGES)[number]["value"];

/** Inclusive calendar days (YYYY-MM-DD) in the administrator's time zone. */
export type ReportPeriod = { from: string; to: string; prevFrom: string; prevTo: string };

export type TrendPoint = { label: string; title: string; received: number; handled: number };

export type EnquiryReport = {
  period: ReportPeriod;
  points: TrendPoint[];
  received: number;
  handled: number;
  previous: { received: number; handled: number };
  /** Current status of the enquiries received in the period. */
  status: Record<EnquiryStatus, number>;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 86_400_000;
const MAX_DAYS = 1096;

const toUtc = (key: string) => Date.parse(`${key}T00:00:00Z`);
const isDayKey = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toUtc(value);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
};

export const addDays = (key: string, days: number) =>
  new Date(toUtc(key) + days * DAY_MS).toISOString().slice(0, 10);

const daysInclusive = (from: string, to: string) =>
  Math.round((toUtc(to) - toUtc(from)) / DAY_MS) + 1;

/** Returns the local calendar day and hour of an instant in one time zone. */
export function createLocalClock(timeZone: string) {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  return (instant: Date) => {
    const parts = Object.fromEntries(format.formatToParts(instant).map((p) => [p.type, p.value]));
    return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
  };
}

/** Today's calendar day (YYYY-MM-DD) where the administrator is. */
export function localToday() {
  return createLocalClock(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC")(new Date())
    .day;
}

function lastYear(key: string) {
  const shifted = `${Number(key.slice(0, 4)) - 1}${key.slice(4)}`;
  return isDayKey(shifted) ? shifted : `${shifted.slice(0, 8)}28`;
}

/** Turns a filter choice into exact days plus the equivalent previous period. */
export function resolvePeriod(
  range: ReportRange,
  today: string,
  customFrom?: string,
  customTo?: string,
): ReportPeriod {
  if (range === "year") {
    const from = `${today.slice(0, 4)}-01-01`;
    return { from, to: today, prevFrom: lastYear(from), prevTo: lastYear(today) };
  }
  let from = addDays(today, -29);
  let to = today;
  if (range === "today") from = today;
  if (range === "7d") from = addDays(today, -6);
  if (range === "90d") from = addDays(today, -89);
  if (range === "custom" && customFrom && customTo && isDayKey(customFrom) && isDayKey(customTo)) {
    [from, to] = customFrom <= customTo ? [customFrom, customTo] : [customTo, customFrom];
    const earliest = addDays(to, 1 - MAX_DAYS);
    if (from < earliest) from = earliest;
  }
  const length = daysInclusive(from, to);
  return { from, to, prevFrom: addDays(from, -length), prevTo: addDays(from, -1) };
}

export function formatDay(key: string, withYear = false) {
  const month = MONTHS[Number(key.slice(5, 7)) - 1] ?? "";
  return `${Number(key.slice(8, 10))} ${month}${withYear ? ` ${key.slice(0, 4)}` : ""}`;
}

type Bucket = TrendPoint & { from: string; to: string; hour?: number };

function buildBuckets({ from, to }: ReportPeriod): Bucket[] {
  const empty = { received: 0, handled: 0 };
  const days = daysInclusive(from, to);
  if (days === 1) {
    return Array.from({ length: 24 }, (_, hour) => {
      const label = `${String(hour).padStart(2, "0")}:00`;
      return { ...empty, label, title: `${formatDay(from, true)}, ${label}`, from, to, hour };
    });
  }
  const buckets: Bucket[] = [];
  let start = from;
  while (start <= to) {
    let end = start;
    if (days > 120) end = addDays(`${addDays(`${start.slice(0, 7)}-01`, 31).slice(0, 7)}-01`, -1);
    else if (days > 31) end = addDays(start, 6);
    if (end > to) end = to;
    const month = MONTHS[Number(start.slice(5, 7)) - 1] ?? "";
    const spansYears = from.slice(0, 4) !== to.slice(0, 4);
    buckets.push({
      ...empty,
      from: start,
      to: end,
      label: days > 120 ? `${month}${spansYears ? ` ${start.slice(2, 4)}` : ""}` : formatDay(start),
      title:
        start === end ? formatDay(start, true) : `${formatDay(start)} – ${formatDay(end, true)}`,
    });
    start = addDays(end, 1);
  }
  return buckets;
}

/**
 * Received counts use the day an enquiry arrived; handled counts use the day it first moved on from New.
 * Spam is left out of both and only appears in the status breakdown.
 */
export function summarizeEnquiries(
  rows: EnquiryRow[],
  period: ReportPeriod,
  timeZone: string,
): EnquiryReport {
  const clock = createLocalClock(timeZone);
  const buckets = buildBuckets(period);
  const report = {
    received: 0,
    handled: 0,
    previous: { received: 0, handled: 0 },
    status: Object.fromEntries(ALL_STATUSES.map((s) => [s, 0])) as Record<EnquiryStatus, number>,
  };
  const count = (iso: string, key: "received" | "handled") => {
    const { day, hour } = clock(new Date(iso));
    if (day >= period.prevFrom && day <= period.prevTo) report.previous[key] += 1;
    if (day < period.from || day > period.to) return;
    report[key] += 1;
    const bucket = buckets.find(
      (b) => day >= b.from && day <= b.to && (b.hour === undefined || b.hour === hour),
    );
    if (bucket) bucket[key] += 1;
  };
  for (const row of rows) {
    const { day } = clock(new Date(row.created_at));
    if (day >= period.from && day <= period.to) {
      report.status[toStatus(row.status)] += 1;
    }
    if (row.status === "spam") continue;
    count(row.created_at, "received");
    if (isHandled(row.status)) count(row.handled_at ?? row.created_at, "handled");
  }
  return {
    period,
    points: buckets.map(({ label, title, received, handled }) => ({
      label,
      title,
      received,
      handled,
    })),
    ...report,
  };
}

/** Percentage change, or null when the previous period has nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  return previous === 0 ? null : Math.round(((current - previous) / previous) * 100);
}
