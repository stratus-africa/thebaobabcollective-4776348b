import { CalendarDays, ChevronRight, MapPin, Users, Wallet } from "lucide-react";
import type { EnquiryListRow } from "@/lib/enquiries.functions";
import { EmailStatus, FollowUpBadge, PriorityBadge, StatusBadge } from "./EnquiryBadges";

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export function travellers(adults: number | null, children: number | null) {
  const parts = [];
  if (adults) parts.push(`${adults} ${adults === 1 ? "adult" : "adults"}`);
  if (children) parts.push(`${children} ${children === 1 ? "child" : "children"}`);
  return parts.join(", ") || null;
}

export function EnquiryList({
  rows,
  today,
  onOpen,
}: {
  rows: EnquiryListRow[];
  today: string;
  onOpen: (id: string) => void;
}) {
  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-background">
      {rows.map((e) => (
        <li
          key={e.id}
          className={`relative grid gap-x-6 gap-y-3 p-4 transition-colors hover:bg-accent/40 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-center ${
            e.priority === "high" ? "shadow-[inset_3px_0_0_var(--destructive)]" : ""
          }`}
        >
          <div className="min-w-0 text-sm">
            <button
              type="button"
              onClick={() => onOpen(e.id)}
              aria-label={`Open enquiry from ${e.name}`}
              className="max-w-full truncate text-left font-semibold outline-hidden after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
            >
              {e.name}
            </button>
            <p className="truncate text-muted-foreground">{e.email}</p>
            <p className="truncate text-muted-foreground">{e.phone}</p>
          </div>
          <div className="min-w-0 space-y-1 text-sm">
            <Fact icon={MapPin} label="Destination" value={e.destination} />
            <Fact icon={CalendarDays} label="Travel dates" value={e.travel_dates} />
          </div>
          <div className="min-w-0 space-y-1 text-sm">
            <Fact icon={Users} label="Travellers" value={travellers(e.adults, e.children)} />
            <Fact icon={Wallet} label="Budget" value={e.budget} />
            {e.trip_type && <p className="truncate text-muted-foreground">{e.trip_type}</p>}
          </div>
          <div className="min-w-0 space-y-1 text-xs text-muted-foreground">
            <p>Received {formatDateTime(e.created_at)}</p>
            <EmailStatus value={e.email_status} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:col-span-2 xl:col-span-1 xl:w-52 xl:justify-end">
            <PriorityBadge value={e.priority} />
            <StatusBadge value={e.status} />
            {e.follow_up_on && <FollowUpBadge dueOn={e.follow_up_on} today={today} />}
            <ChevronRight className="ml-auto size-4 text-muted-foreground xl:ml-1" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: string | null;
}) {
  return (
    <p className="flex min-w-0 items-center gap-2" title={value ? `${label}: ${value}` : undefined}>
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="sr-only">{label}: </span>
      <span className={value ? "truncate" : "truncate text-muted-foreground"}>
        {value ?? "Not given"}
      </span>
    </p>
  );
}
