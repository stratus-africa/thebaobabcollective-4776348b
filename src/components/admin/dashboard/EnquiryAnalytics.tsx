import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChartLine } from "lucide-react";
import { EnquiryLineChart, StatusDonut } from "@/components/admin/DashboardCharts";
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
import { Skeleton } from "@/components/ui/skeleton";
import { adminEnquiryReport } from "@/lib/dashboard.functions";
import {
  REPORT_RANGES,
  createLocalClock,
  formatDay,
  percentChange,
  type ReportRange,
} from "@/lib/enquiry-trends";
import { STATUS_COLOURS } from "@/components/admin/enquiries/EnquiryBadges";
import { ALL_STATUSES, STATUS_LABELS } from "@/lib/enquiry-workflow";
import { DashboardPanel } from "./DashboardPanel";

export type ReportFilter = { range: ReportRange; from?: string; to?: string };

function Change({ current, previous }: { current: number; previous: number }) {
  const change = percentChange(current, previous);
  return (
    <p className="mt-1 text-xs text-muted-foreground">
      {change === null ? (
        "None in the previous period"
      ) : (
        <>
          <span className="font-medium text-foreground">
            {change > 0 ? "+" : ""}
            {change}%
          </span>{" "}
          from {previous} in the previous period
        </>
      )}
    </p>
  );
}

export function EnquiryAnalytics({
  filter,
  onFilterChange,
  className,
}: {
  filter: ReportFilter;
  onFilterChange: (filter: ReportFilter) => void;
  className?: string;
}) {
  const fetchReport = useServerFn(adminEnquiryReport);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = useQuery({
    queryKey: ["admin-enquiry-report", filter, timeZone],
    queryFn: () => fetchReport({ data: { ...filter, timeZone } }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  const report = query.data;
  const [from, setFrom] = useState(filter.from ?? "");
  const [to, setTo] = useState(filter.to ?? "");
  useEffect(() => {
    setFrom(filter.from ?? "");
    setTo(filter.to ?? "");
  }, [filter.from, filter.to]);

  const changeRange = (range: ReportRange) => {
    if (range !== "custom") return onFilterChange({ range });
    const today = createLocalClock(timeZone)(new Date()).day;
    onFilterChange({
      range,
      from: report?.period.from ?? today,
      to: report?.period.to ?? today,
    });
  };

  // "Handled" is historical, so it only appears while the period contains such records.
  const statuses = ALL_STATUSES.filter((s) => s !== "handled" || report?.status.handled).map(
    (s) => ({ label: STATUS_LABELS[s], value: report?.status[s] ?? 0, ...STATUS_COLOURS[s] }),
  );
  const statusTotal = statuses.reduce((sum, s) => sum + s.value, 0);
  const period = report?.period;

  return (
    <DashboardPanel
      icon={ChartLine}
      title="Enquiry Analytics"
      description={
        period
          ? `${formatDay(period.from, true)} to ${formatDay(period.to, true)}, compared with ${formatDay(period.prevFrom, true)} to ${formatDay(period.prevTo, true)}`
          : "Enquiries received and handled"
      }
      className={className}
      action={
        <Select value={filter.range} onValueChange={(v) => changeRange(v as ReportRange)}>
          <SelectTrigger className="w-40" aria-label="Reporting period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {REPORT_RANGES.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
      contentClassName="space-y-5"
    >
      {filter.range === "custom" && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            onFilterChange({ range: "custom", from, to });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="report-from">From</Label>
            <Input
              id="report-from"
              type="date"
              required
              max={to || undefined}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-to">To</Label>
            <Input
              id="report-to"
              type="date"
              required
              min={from || undefined}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline">
            Apply
          </Button>
        </form>
      )}

      {query.isError ? (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm">
          <span>Enquiry figures could not be loaded.</span>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : !report ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div
          aria-busy={query.isPlaceholderData}
          className={`space-y-5 transition-opacity ${query.isPlaceholderData ? "opacity-50" : ""}`}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["Received", "received", "bg-chart-blue"],
                ["Handled", "handled", "bg-chart-green"],
              ] as const
            ).map(([label, key, dot]) => (
              <div key={key} role="group" aria-label={label} className="rounded-md border p-4">
                <p className="flex items-center gap-2 text-xs font-medium">
                  <span className={`size-2 rounded-full ${dot}`} />
                  {label}
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{report[key]}</p>
                <Change current={report[key]} previous={report.previous[key]} />
              </div>
            ))}
          </div>
          <EnquiryLineChart data={report.points} />
          <div className="border-t pt-5">
            <h3 className="text-sm font-medium">Status of enquiries received in this period</h3>
            <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-4">
              <StatusDonut slices={statuses} />
              <dl className="min-w-44 flex-1 space-y-2.5 text-sm">
                {statuses.map((s) => (
                  <div key={s.label} className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${s.dot}`} />
                    <dt>{s.label}</dt>
                    <dd className="ml-auto tabular-nums">
                      <span className="font-semibold">{s.value}</span>
                      <span className="ml-2 inline-block w-10 text-right text-xs text-muted-foreground">
                        {statusTotal ? Math.round((s.value / statusTotal) * 100) : 0}%
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Received and handled totals leave out spam. An enquiry counts as handled on the day you
            first moved it on from New.
          </p>
        </div>
      )}
    </DashboardPanel>
  );
}
