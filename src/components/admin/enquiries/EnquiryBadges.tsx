import { AlertCircle, ArrowDown, ArrowUp, CalendarClock, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDay } from "@/lib/enquiry-trends";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  followUpState,
  toPriority,
  toStatus,
  type EnquiryStatus,
} from "@/lib/enquiry-workflow";
import { cn } from "@/lib/utils";

/** One colour per status, shared by the enquiry list and the dashboard chart. */
export const STATUS_COLOURS: Record<EnquiryStatus, { dot: string; stroke: string }> = {
  new: { dot: "bg-chart-amber", stroke: "stroke-chart-amber" },
  contacted: { dot: "bg-chart-blue", stroke: "stroke-chart-blue" },
  quoted: { dot: "bg-chart-teal", stroke: "stroke-chart-teal" },
  follow_up: { dot: "bg-chart-violet", stroke: "stroke-chart-violet" },
  confirmed: { dot: "bg-chart-green", stroke: "stroke-chart-green" },
  lost: { dot: "bg-chart-red", stroke: "stroke-chart-red" },
  spam: { dot: "bg-chart-slate", stroke: "stroke-chart-slate" },
  handled: { dot: "bg-primary", stroke: "stroke-primary" },
};

export function StatusBadge({ value }: { value: string }) {
  const status = toStatus(value);
  return (
    <Badge variant="outline" className="gap-1.5 whitespace-nowrap font-medium">
      <span className={cn("size-2 rounded-full", STATUS_COLOURS[status].dot)} />
      {STATUS_LABELS[status]}
    </Badge>
  );
}

/** High stands out; normal is left unmarked so the list stays calm. */
export function PriorityBadge({ value }: { value: string }) {
  const priority = toPriority(value);
  if (priority === "normal") return null;
  const high = priority === "high";
  const Icon = high ? ArrowUp : ArrowDown;
  return (
    <Badge
      variant={high ? "destructive" : "outline"}
      className="gap-1 whitespace-nowrap font-medium shadow-none"
    >
      <Icon className="size-3" />
      {PRIORITY_LABELS[priority]} priority
    </Badge>
  );
}

export function FollowUpBadge({ dueOn, today }: { dueOn: string; today: string }) {
  const state = followUpState(dueOn, today);
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 whitespace-nowrap font-medium",
        state === "overdue" && "border-destructive/40 bg-destructive/10 text-destructive",
        state === "today" && "border-stat-amber-border bg-stat-amber text-stat-amber-fg",
      )}
    >
      <CalendarClock className="size-3" />
      {state === "overdue"
        ? `Overdue since ${formatDay(dueOn)}`
        : state === "today"
          ? "Follow up today"
          : `Follow up ${formatDay(dueOn, true)}`}
    </Badge>
  );
}

const EMAIL_LABELS: Record<string, string> = {
  pending: "Notification queued",
  sent: "Notification sent",
  delivered: "Notification delivered",
  failed: "Notification failed",
  dlq: "Notification failed",
  bounced: "Notification bounced",
  complained: "Notification marked as spam",
  suppressed: "Notification blocked",
  unknown: "Email status unavailable",
};
export const emailLabel = (status: string) => EMAIL_LABELS[status] ?? `Notification ${status}`;
export const emailFailed = (status: string) =>
  ["failed", "dlq", "bounced", "complained", "suppressed"].includes(status);

export function EmailStatus({ value }: { value: { status: string } | null }) {
  const failed = value ? emailFailed(value.status) : false;
  const Icon = failed ? AlertCircle : Mail;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs",
        failed ? "font-medium text-destructive" : "text-muted-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0" />
      {value ? emailLabel(value.status) : "No notification recorded"}
    </span>
  );
}
