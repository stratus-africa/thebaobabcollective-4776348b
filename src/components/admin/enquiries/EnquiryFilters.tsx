import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  WORKFLOW_STATUSES,
  type EnquiryCounts,
} from "@/lib/enquiry-workflow";
import { cn } from "@/lib/utils";
import { STATUS_COLOURS } from "./EnquiryBadges";

export type EnquirySearch = {
  /** The enquiry whose details are open. */
  id?: string;
  status?: string;
  priority?: string;
  followUp?: string;
  q?: string;
  destination?: string;
  travel?: string;
  from?: string;
  to?: string;
  page?: string;
};
export type EnquiryFilter = Omit<EnquirySearch, "id" | "page">;

const TEXT_FIELDS = ["q", "destination", "travel"] as const;

export function StatusTabs({
  value,
  counts,
  onChange,
}: {
  value: string;
  counts: EnquiryCounts | undefined;
  onChange: (status: string) => void;
}) {
  const tabs = [
    { value: "all", label: "All", count: counts?.allActive, dot: "" },
    ...WORKFLOW_STATUSES.map((s) => ({
      value: s as string,
      label: STATUS_LABELS[s],
      count: counts?.active[s],
      dot: STATUS_COLOURS[s].dot,
    })),
    // Only shown while records from before the new statuses exist.
    ...(counts?.active.handled || value === "handled"
      ? [
          {
            value: "handled",
            label: STATUS_LABELS.handled,
            count: counts?.active.handled,
            dot: STATUS_COLOURS.handled.dot,
          },
        ]
      : []),
    { value: "archived", label: "Archived", count: counts?.archived, dot: "" },
  ];
  return (
    <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Button
          key={t.value}
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "gap-2 font-medium",
            value === t.value && "border-primary bg-accent text-primary hover:bg-accent",
          )}
        >
          {t.dot && <span className={cn("size-2 rounded-full", t.dot)} />}
          {t.label}
          <span className="tabular-nums text-muted-foreground">{t.count ?? "–"}</span>
        </Button>
      ))}
    </div>
  );
}

export function EnquiryFilters({
  filter,
  counts,
  onChange,
}: {
  filter: EnquiryFilter;
  counts: EnquiryCounts | undefined;
  onChange: (patch: EnquiryFilter) => void;
}) {
  const saved = {
    q: filter.q ?? "",
    destination: filter.destination ?? "",
    travel: filter.travel ?? "",
  };
  const [text, setText] = useState(saved);
  const apply = useRef(onChange);
  apply.current = onChange;

  // Follow the address when it changes from outside, such as "Clear filters" or the back button.
  useEffect(() => {
    setText({ q: saved.q, destination: saved.destination, travel: saved.travel });
  }, [saved.q, saved.destination, saved.travel]);

  // Search once typing pauses.
  useEffect(() => {
    if (TEXT_FIELDS.every((key) => text[key].trim() === saved[key])) return;
    const timer = setTimeout(() => {
      apply.current({
        q: text.q.trim() || undefined,
        destination: text.destination.trim() || undefined,
        travel: text.travel.trim() || undefined,
      });
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing starts the timer
  }, [text]);

  const active = Object.entries(filter).some(([key, value]) => key !== "status" && value);

  return (
    <div className="grid gap-3 rounded-lg border bg-background p-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="enquiry-search">Search</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="enquiry-search"
            type="search"
            maxLength={120}
            value={text.q}
            onChange={(e) => setText({ ...text, q: e.target.value })}
            placeholder="Name, email, phone or message"
            className="pl-9"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enquiry-destination">Destination</Label>
        <Input
          id="enquiry-destination"
          maxLength={120}
          value={text.destination}
          onChange={(e) => setText({ ...text, destination: e.target.value })}
          placeholder="For example, Kenya"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enquiry-travel">Travel dates</Label>
        <Input
          id="enquiry-travel"
          maxLength={120}
          value={text.travel}
          onChange={(e) => setText({ ...text, travel: e.target.value })}
          placeholder="For example, July"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enquiry-priority">Priority</Label>
        <Select
          value={filter.priority ?? "any"}
          onValueChange={(v) => onChange({ priority: v === "any" ? undefined : v })}
        >
          <SelectTrigger id="enquiry-priority">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any priority</SelectItem>
            {PRIORITIES.map((p) => (
              <SelectItem key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enquiry-followup">Follow-ups</Label>
        <Select
          value={filter.followUp ?? "any"}
          onValueChange={(v) => onChange({ followUp: v === "any" ? undefined : v })}
        >
          <SelectTrigger id="enquiry-followup">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">With or without</SelectItem>
            <SelectItem value="overdue">Overdue ({counts?.overdue ?? "–"})</SelectItem>
            <SelectItem value="upcoming">Today and upcoming ({counts?.upcoming ?? "–"})</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enquiry-from">Received from</Label>
        <Input
          id="enquiry-from"
          type="date"
          max={filter.to}
          value={filter.from ?? ""}
          onChange={(e) => onChange({ from: e.target.value || undefined })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="enquiry-to">Received to</Label>
        <Input
          id="enquiry-to"
          type="date"
          min={filter.from}
          value={filter.to ?? ""}
          onChange={(e) => onChange({ to: e.target.value || undefined })}
        />
      </div>
      {active && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-fit"
          onClick={() =>
            onChange({
              q: undefined,
              destination: undefined,
              travel: undefined,
              priority: undefined,
              followUp: undefined,
              from: undefined,
              to: undefined,
            })
          }
        >
          <X />
          Clear filters
        </Button>
      )}
    </div>
  );
}
