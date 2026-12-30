import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, MessageSquare, Plane } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { PrivateTravelList } from "@/components/admin/PrivateTravelList";
import { EnquiryDetail } from "@/components/admin/enquiries/EnquiryDetail";
import {
  EnquiryFilters,
  StatusTabs,
  type EnquiryFilter,
  type EnquirySearch,
} from "@/components/admin/enquiries/EnquiryFilters";
import { EnquiryList } from "@/components/admin/enquiries/EnquiryList";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ENQUIRIES_PER_PAGE,
  adminEnquiryCounts,
  adminListEnquiries,
  type EnquiryListInput,
} from "@/lib/enquiries.functions";
import { localToday } from "@/lib/enquiry-trends";
import { ALL_STATUSES, PRIORITIES } from "@/lib/enquiry-workflow";

const SEARCH_KEYS = [
  "id",
  "status",
  "priority",
  "followUp",
  "q",
  "destination",
  "travel",
  "from",
  "to",
  "page",
] as const;

export const Route = createFileRoute("/_authenticated/admin/enquiries")({
  // Filters and the open enquiry live in the address, so links and the back button keep them.
  validateSearch: (search: Record<string, unknown>): EnquirySearch => {
    const result: EnquirySearch = {};
    for (const key of SEARCH_KEYS) {
      const value = search[key];
      if ((typeof value === "string" && value) || typeof value === "number") {
        result[key] = String(value);
      }
    }
    return result;
  },
  head: () => ({ meta: [{ title: "Enquiries | The Baobab Collective Admin" }] }),
  component: EnquiriesTabs,
});

function EnquiriesTabs() {
  return (
    <Tabs defaultValue="enquiries" className="space-y-6">
      <TabsList>
        <TabsTrigger value="enquiries">Enquiries</TabsTrigger>
        <TabsTrigger value="private-travel">Private Travel</TabsTrigger>
      </TabsList>
      <TabsContent value="enquiries" className="mt-0">
        <EnquiriesAdmin />
      </TabsContent>
      <TabsContent value="private-travel" className="mt-0 space-y-6">
        <AdminPageHeader
          icon={Plane}
          title="Private Travel Requests"
          description="Bespoke private travel enquiries."
        />
        <PrivateTravelList />
      </TabsContent>
    </Tabs>
  );
}

/** Start of a calendar day where the administrator is, or undefined for an invalid date. */
function dayStart(day: string | undefined, plusDays = 0) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const date = new Date(`${day}T00:00:00`);
  if (Number.isNaN(date.getTime())) return undefined;
  date.setDate(date.getDate() + plusDays);
  return date.toISOString();
}

function toListInput(search: EnquirySearch, today: string): EnquiryListInput {
  const status = ["archived", ...ALL_STATUSES].find((s) => s === search.status) ?? "all";
  return {
    status,
    today,
    priority: PRIORITIES.find((p) => p === search.priority),
    followUp: (["overdue", "upcoming"] as const).find((f) => f === search.followUp),
    search: search.q?.slice(0, 120),
    destination: search.destination?.slice(0, 120),
    travelDates: search.travel?.slice(0, 120),
    receivedFrom: dayStart(search.from),
    receivedBefore: dayStart(search.to, 1),
    page: Math.min(100_000, Math.max(1, Math.floor(Number(search.page)) || 1)),
  };
}

function EnquiriesAdmin() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const list = useServerFn(adminListEnquiries);
  const count = useServerFn(adminEnquiryCounts);
  const today = localToday();
  const input = toListInput(search, today);

  const counts = useQuery({
    queryKey: ["admin-enquiries", "counts", today],
    queryFn: () => count({ data: { today } }),
  });
  const query = useQuery({
    queryKey: ["admin-enquiries", "list", input],
    queryFn: () => list({ data: input }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / ENQUIRIES_PER_PAGE));
  const first = data ? (data.page - 1) * ENQUIRIES_PER_PAGE + 1 : 0;

  const applyFilter = (patch: EnquiryFilter) =>
    void navigate({
      search: (prev) => ({ ...prev, ...patch, page: undefined }),
      replace: true,
      resetScroll: false,
    });
  const goToPage = (page: number) =>
    void navigate({ search: (prev) => ({ ...prev, page: page > 1 ? String(page) : undefined }) });
  const { id: _id, page: _page, ...filter } = search;
  const filtered = Object.entries(filter).some(([key, value]) => key !== "status" && value);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        icon={MessageSquare}
        title="Enquiries"
        description="Follow each customer from first message to confirmed trip."
      />
      <StatusTabs
        value={input.status ?? "all"}
        counts={counts.data}
        onChange={(status) => applyFilter({ status: status === "all" ? undefined : status })}
      />
      <EnquiryFilters filter={filter} counts={counts.data} onChange={applyFilter} />

      {query.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <span>Enquiries could not be loaded.</span>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : !data ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <div
          aria-busy={query.isPlaceholderData}
          className={`space-y-4 transition-opacity ${query.isPlaceholderData ? "opacity-50" : ""}`}
        >
          {data.rows.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
              <p>{filtered ? "No enquiries match these filters." : "No enquiries here."}</p>
              {filtered && input.status !== "archived" && (
                <p className="mt-1">Archived enquiries are only shown under Archived.</p>
              )}
            </div>
          ) : (
            <EnquiryList
              rows={data.rows}
              today={today}
              onOpen={(id) =>
                void navigate({ search: (prev) => ({ ...prev, id }), resetScroll: false })
              }
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p role="status">
              {data.total === 0
                ? "0 enquiries"
                : `Showing ${first} to ${first + data.rows.length - 1} of ${data.total}`}
            </p>
            {pages > 1 && (
              <nav aria-label="Enquiry pages" className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => goToPage(data.page - 1)}
                >
                  <ChevronLeft />
                  Previous
                </Button>
                <span className="tabular-nums">
                  Page {data.page} of {pages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page >= pages}
                  onClick={() => goToPage(data.page + 1)}
                >
                  Next
                  <ChevronRight />
                </Button>
              </nav>
            )}
          </div>
        </div>
      )}

      <EnquiryDetail
        id={search.id}
        today={today}
        onClose={() =>
          void navigate({
            search: (prev) => ({ ...prev, id: undefined }),
            replace: true,
            resetScroll: false,
          })
        }
      />
    </div>
  );
}
