import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building,
  FileText,
  HelpCircle,
  LayoutList,
  Leaf,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Star,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ActionRequired } from "@/components/admin/dashboard/ActionRequired";
import { AdminLink } from "@/components/admin/dashboard/AdminLink";
import { DashboardPanel } from "@/components/admin/dashboard/DashboardPanel";
import { EnquiryAnalytics, type ReportFilter } from "@/components/admin/dashboard/EnquiryAnalytics";
import { RecentActivity } from "@/components/admin/dashboard/RecentActivity";
import { SummaryCards } from "@/components/admin/dashboard/SummaryCards";
import { Button } from "@/components/ui/button";
import { adminDashboard } from "@/lib/dashboard.functions";
import { REPORT_RANGES } from "@/lib/enquiry-trends";

type DashboardSearch = { range?: string; from?: string; to?: string };

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: (search: Record<string, unknown>): DashboardSearch => {
    const result: DashboardSearch = {};
    for (const key of ["range", "from", "to"] as const) {
      const value = search[key];
      if (typeof value === "string") result[key] = value;
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "Dashboard | The Baobab Collective Admin" },
      {
        name: "description",
        content: "Manage Baobab Collective content, traveller enquiries and website activity.",
      },
      { property: "og:title", content: "Baobab Collective Admin Dashboard" },
      {
        property: "og:description",
        content: "Website content and traveller enquiry management for The Baobab Collective.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good Morning" : hour < 18 ? "Good Afternoon" : "Good Evening";
}

function Dashboard() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const fn = useServerFn(adminDashboard);
  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => fn(),
    staleTime: 30_000,
  });
  const [name, setName] = useState("Admin");
  useEffect(() => {
    void supabase.auth.getUser().then(({ data: u }) => {
      const meta = u.user?.user_metadata as Record<string, unknown> | undefined;
      const full = meta?.["full_name"] ?? meta?.["name"];
      if (typeof full === "string" && full.trim()) setName(full.trim());
    });
  }, []);

  const filter = useMemo<ReportFilter>(() => {
    const range = REPORT_RANGES.find((r) => r.value === search.range)?.value ?? "30d";
    if (range !== "custom" || !search.from || !search.to) {
      return { range: range === "custom" ? "30d" : range };
    }
    return { range, from: search.from, to: search.to };
  }, [search.range, search.from, search.to]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-enquiry-report"] });
  };

  const unanswered = data?.enquiries.new ?? 0;
  const content = [
    {
      label: "Partner lodges",
      value: data?.lodges.total,
      detail: `${data?.lodges.published ?? 0} published`,
      icon: Building,
      to: "/admin/content/lodges",
    },
    {
      label: "Journal articles",
      value: data?.journal.total,
      detail: `${data?.journal.drafts ?? 0} drafts`,
      icon: FileText,
      to: "/admin/journal",
    },
    {
      label: "Testimonials",
      value: data?.testimonials,
      detail: "Guest reviews",
      icon: Star,
      to: "/admin/content/testimonials",
    },
    {
      label: "FAQs",
      value: data?.faqs,
      detail: "Help and answers",
      icon: HelpCircle,
      to: "/admin/content/faqs",
    },
    {
      label: "Subscribers",
      value: data?.subscribers,
      detail: "Newsletter list",
      icon: Mail,
      to: "/admin/subscribers",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1800px] space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            disabled={isFetching}
            onClick={refresh}
          >
            <RefreshCw className={isFetching ? "animate-spin" : ""} />
          </Button>
          <Button asChild variant="outline">
            <Link to="/admin/adventures/$slug" params={{ slug: "new" }}>
              <Plus />
              New adventure
            </Link>
          </Button>
        </div>
      </div>

      <section className="relative overflow-hidden rounded-lg border border-stat-green-border bg-stat-green p-5 sm:p-6">
        <Leaf
          className="absolute -bottom-5 right-4 size-28 sm:right-1/3 rotate-12 text-primary/10"
          strokeWidth={1.2}
          aria-hidden="true"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-foreground/75">
              {new Date().toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <p className="mt-1 break-words text-2xl font-bold text-primary">
              {greeting()}, {name}
            </p>
            <p className="mt-1 text-sm text-foreground/80">
              Here&apos;s what&apos;s happening with The Baobab Collective today.
            </p>
          </div>
          <Button asChild>
            <Link to="/admin/enquiries">
              <MessageSquare />
              {unanswered > 0
                ? `Review ${unanswered} new ${unanswered === 1 ? "enquiry" : "enquiries"}`
                : "Open enquiries"}
            </Link>
          </Button>
        </div>
      </section>

      {isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <span>
            {data
              ? "The latest figures could not be loaded. You are seeing the previous ones."
              : "Dashboard figures could not be loaded."}
          </span>
          <Button variant="outline" size="sm" onClick={refresh}>
            Retry
          </Button>
        </div>
      )}

      <SummaryCards data={data} loading={isLoading} />

      {/* One column on small screens (actions first), two independent columns on wide ones. */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <div className="contents xl:block xl:min-w-0 xl:space-y-5">
          <EnquiryAnalytics
            filter={filter}
            onFilterChange={(next) =>
              void navigate({ search: { ...next }, replace: true, resetScroll: false })
            }
            className="order-2"
          />
          {(data || !isError) && <RecentActivity items={data?.activity} className="order-3" />}
        </div>
        {(data || !isError) && (
          <div className="contents xl:block xl:min-w-0 xl:space-y-5">
            <ActionRequired items={data?.attention} className="order-1" />
            <DashboardPanel
              className="order-4"
              icon={LayoutList}
              title="Other Content"
              description="The rest of your website"
              contentClassName="p-2"
            >
              <ul>
                {content.map((item) => (
                  <li key={item.label}>
                    <AdminLink
                      to={item.to}
                      className="flex items-center gap-3 rounded-md px-3 py-3 text-sm outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <item.icon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 font-medium">{item.label}</span>
                      <span className="text-xs text-muted-foreground">{item.detail}</span>
                      <span className="w-8 text-right font-semibold tabular-nums">
                        {isLoading ? "…" : (item.value ?? "—")}
                      </span>
                    </AdminLink>
                  </li>
                ))}
              </ul>
            </DashboardPanel>
          </div>
        )}
      </div>
    </div>
  );
}
