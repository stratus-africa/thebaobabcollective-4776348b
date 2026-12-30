/** The workflow, in order. These are the statuses the administrator can choose. */
export const WORKFLOW_STATUSES = [
  "new",
  "contacted",
  "quoted",
  "follow_up",
  "confirmed",
  "lost",
  "spam",
] as const;
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];
/** "handled" is the historical status from before the workflow. It is kept, never assigned. */
export type EnquiryStatus = WorkflowStatus | "handled";

export const STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  follow_up: "Follow-up Required",
  confirmed: "Confirmed",
  lost: "Lost",
  spam: "Spam",
  handled: "Handled",
};
export const ALL_STATUSES = Object.keys(STATUS_LABELS) as EnquiryStatus[];

export const toStatus = (value: string): EnquiryStatus =>
  ALL_STATUSES.find((s) => s === value) ?? "new";

/** Handled means the enquiry has moved on from New and is not spam. */
export const isHandled = (status: string) => status !== "new" && status !== "spam";

const UNRESOLVED: string[] = ["new", "contacted", "quoted", "follow_up"];

export const PRIORITIES = ["high", "normal", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<Priority, string> = {
  high: "High",
  normal: "Normal",
  low: "Low",
};
export const toPriority = (value: string): Priority =>
  PRIORITIES.find((p) => p === value) ?? "normal";

/** A follow-up due today is not overdue until the day has passed. */
export function followUpState(dueOn: string, today: string): "overdue" | "today" | "upcoming" {
  if (dueOn < today) return "overdue";
  return dueOn === today ? "today" : "upcoming";
}

/** One row per status and archive state, as returned by the enquiry_counts database function. */
export type CountRow = {
  status: string;
  archived: boolean;
  total: number;
  overdue: number;
  upcoming: number;
};

export function summarizeCounts(rows: CountRow[]) {
  const active = Object.fromEntries(ALL_STATUSES.map((s) => [s, 0])) as Record<
    EnquiryStatus,
    number
  >;
  const summary = {
    total: 0,
    archived: 0,
    allActive: 0,
    unresolved: 0,
    /** Bookings won stay counted after the enquiry is archived. */
    confirmed: 0,
    overdue: 0,
    upcoming: 0,
    active,
  };
  for (const row of rows) {
    summary.total += row.total;
    if (row.status === "confirmed") summary.confirmed += row.total;
    if (row.archived) {
      summary.archived += row.total;
      continue;
    }
    summary.allActive += row.total;
    active[toStatus(row.status)] += row.total;
    if (UNRESOLVED.includes(row.status)) summary.unresolved += row.total;
    summary.overdue += row.overdue;
    summary.upcoming += row.upcoming;
  }
  return summary;
}
export type EnquiryCounts = ReturnType<typeof summarizeCounts>;

/** A "contains" pattern in which characters typed by the user have no special meaning. */
export const containsPattern = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;

/** A filter matching the term in any of the columns, safe for commas, quotes and brackets. */
export function anyColumnContains(columns: string[], term: string) {
  const quoted = `"${containsPattern(term).replace(/[\\"]/g, "\\$&")}"`;
  return columns.map((column) => `${column}.ilike.${quoted}`).join(",");
}

/** Hides the sender's network address that the spam limiter stores with the referral. */
export const readableReferral = (value: string | null) =>
  value?.replace(/(\s*\|\s*)?ip=\S*$/, "").trim() || null;
