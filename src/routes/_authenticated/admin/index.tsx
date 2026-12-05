import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { adminDashboard } from "@/lib/admin.functions";
import { MonthlyLineChart, StatusDonut } from "@/components/admin/DashboardCharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import {
  MessageSquare,
  Compass,
  MapPin,
  Building,
  FileText,
  Star,
  HelpCircle,
  Mail,
  Plus,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  Users,
  RefreshCw,
  Eye,
  BarChart3,
  Activity,
  ListChecks,
  LayoutList,
  Leaf,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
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

function formatRelative(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good Morning," : hour < 18 ? "Good Afternoon," : "Good Evening,";
}

function PanelHeader({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Activity;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b p-5">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
            <Icon className="size-4" />
          </span>
          <CardTitle className="truncate text-lg font-semibold">{title}</CardTitle>
        </div>
        <CardDescription className="mt-2 text-xs">{description}</CardDescription>
      </div>
      {children}
    </CardHeader>
  );
}

function Dashboard() {
  const fn = useServerFn(adminDashboard);
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => fn(),
    staleTime: 30_000,
  });
  const [name, setName] = useState("Admin");
  useEffect(() => {
    supabase.auth.getUser().then(({ data: u }) => {
      const meta = u.user?.user_metadata as Record<string, unknown> | undefined;
      const full = meta?.["full_name"] ?? meta?.["name"];
      if (typeof full === "string" && full.trim()) setName(full.trim());
    });
  }, []);

  const stats = [
    {
      label: "Total Enquiries",
      value: data?.enquiries,
      detail: `${data?.unhandled_enquiries ?? 0} unanswered`,
      icon: MessageSquare,
      to: "/admin/enquiries",
      tone: "border-stat-amber-border bg-linear-to-br from-stat-amber to-background text-stat-amber-fg",
    },
    {
      label: "Website Visitors",
      value: data?.visitor_count?.toLocaleString(),
      detail: "Total visits",
      icon: Eye,
      to: "/admin",
      tone: "border-stat-teal-border bg-linear-to-br from-stat-teal to-background text-stat-teal-fg",
    },
    {
      label: "Total Adventures",
      value: data?.total_adventures,
      detail: `${data?.active_adventures ?? 0} active`,
      icon: Compass,
      to: "/admin/adventures",
      tone: "border-stat-green-border bg-linear-to-br from-stat-green to-background text-stat-green-fg",
    },
    {
      label: "Total Destinations",
      value: data?.total_destinations,
      detail: `${data?.active_destinations ?? 0} active`,
      icon: MapPin,
      to: "/admin/content/destinations",
      tone: "border-stat-rose-border bg-linear-to-br from-stat-rose to-background text-stat-rose-fg",
    },
  ];
  const content = [
    {
      label: "Adventures",
      value: data?.total_adventures,
      detail: `${data?.active_adventures ?? 0} active`,
      icon: Compass,
      to: "/admin/adventures",
    },
    {
      label: "Destinations",
      value: data?.total_destinations,
      detail: `${data?.active_destinations ?? 0} active`,
      icon: MapPin,
      to: "/admin/content/destinations",
    },
    {
      label: "Partner lodges",
      value: data?.total_lodges,
      detail: `${data?.active_lodges ?? 0} active`,
      icon: Building,
      to: "/admin/content/lodges",
    },
    {
      label: "Journal articles",
      value: data?.total_journal,
      detail: `${data?.draft_articles ?? 0} drafts`,
      icon: FileText,
      to: "/admin/journal",
    },
    {
      label: "Testimonials",
      value: data?.total_testimonials,
      detail: "Guest reviews",
      icon: Star,
      to: "/admin/content/testimonials",
    },
    {
      label: "FAQs",
      value: data?.total_faqs,
      detail: "Help & answers",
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
  const attention = data?.needsAttention ?? [];
  const trends = data?.enquiry_trends;
  const statusTotal = trends ? trends.status.new + trends.status.handled + trends.status.spam : 0;
  const slices = [
    {
      label: "New",
      value: trends?.status.new ?? 0,
      stroke: "stroke-chart-red",
      dot: "bg-chart-red",
    },
    {
      label: "Handled",
      value: trends?.status.handled ?? 0,
      stroke: "stroke-chart-green",
      dot: "bg-chart-green",
    },
    {
      label: "Spam",
      value: trends?.status.spam ?? 0,
      stroke: "stroke-chart-slate",
      dot: "bg-chart-slate",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1800px] space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Overview of enquiries, visitors and website content.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh dashboard"
            title="Refresh dashboard"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCw className={isFetching ? "animate-spin" : ""} />
          </Button>
          <Button asChild>
            <Link to="/admin/adventures">
              <Plus />
              <span className="hidden sm:inline">New adventure</span>
            </Link>
          </Button>
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <span>Dashboard numbers could not be loaded.</span>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}

      <section className="relative overflow-hidden rounded-lg border border-stat-green-border bg-linear-to-r from-stat-green via-stat-teal to-stat-green p-6 sm:p-7">
        <span
          className="absolute left-[8%] top-4 size-3 rounded-full bg-primary/15"
          aria-hidden="true"
        />
        <span
          className="absolute left-[44%] top-5 size-1.5 rounded-full bg-primary/20"
          aria-hidden="true"
        />
        <span
          className="absolute left-[58%] bottom-10 size-1.5 rounded-full bg-primary/20"
          aria-hidden="true"
        />
        <span
          className="absolute right-[30%] top-8 size-2 rounded-full bg-primary/15"
          aria-hidden="true"
        />
        <span className="absolute inset-x-0 bottom-0 h-3 bg-primary/10" aria-hidden="true" />
        <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6">
          <div className="min-w-0">
            <p className="text-sm text-foreground/80">{greeting()}</p>
            <p className="mt-1 truncate text-3xl font-bold text-primary">{name} 👋</p>
            <p className="mt-2 text-sm text-foreground/80">
              Here&apos;s what&apos;s happening with The Baobab Collective today.
            </p>
          </div>
          <div className="relative hidden h-24 w-36 shrink-0 sm:block" aria-hidden="true">
            <Leaf
              className="absolute bottom-0 left-0 size-16 -rotate-12 text-primary/35"
              strokeWidth={1.2}
            />
            <Leaf
              className="absolute bottom-0 right-6 size-20 rotate-12 text-primary/25"
              strokeWidth={1.2}
            />
            <span className="absolute right-0 top-0 flex size-10 items-center justify-center rounded-md bg-background text-primary shadow-sm">
              <BarChart3 className="size-5" />
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            to={stat.to as any}
            className={`rounded-lg border p-6 outline-hidden transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring ${stat.tone}`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium">{stat.label}</p>
              <stat.icon className="size-7 shrink-0" strokeWidth={1.6} />
            </div>
            {isLoading ? (
              <Skeleton className="mt-3 h-8 w-16" />
            ) : (
              <p className="mt-2 text-2xl font-bold tabular-nums">{stat.value ?? "—"}</p>
            )}
            <p className="mt-1 text-xs">{stat.detail}</p>
          </Link>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="min-w-0 rounded-lg shadow-none">
          <PanelHeader
            icon={MessageSquare}
            title="Monthly Enquiries"
            description={`Enquiries received and handled each month${trends ? ` in ${trends.year}` : ""}`}
          >
            <div className="flex items-center gap-3 rounded-md border px-3 py-1.5 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-blue" />
                Enquiries
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-green" />
                Handled
              </span>
            </div>
          </PanelHeader>
          <CardContent className="p-5">
            {isLoading || !trends ? (
              <Skeleton className="aspect-[760/300] w-full" />
            ) : (
              <MonthlyLineChart data={trends.months} />
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-lg shadow-none">
          <PanelHeader
            icon={MessageSquare}
            title="Enquiries"
            description="Status wise distribution"
          >
            <Badge
              variant="outline"
              className="border-stat-green-border bg-stat-green text-stat-green-fg"
            >
              Total: {statusTotal}
            </Badge>
          </PanelHeader>
          <CardContent className="space-y-5 p-5">
            {isLoading ? (
              <Skeleton className="mx-auto size-40 rounded-full" />
            ) : (
              <StatusDonut slices={slices} />
            )}
            <div className="grid grid-cols-3 gap-2">
              {slices.map((s) => (
                <div key={s.label} className="rounded-md border p-3">
                  <p className="flex items-center gap-2 text-xs font-medium">
                    <span className={`size-2.5 shrink-0 rounded-full ${s.dot}`} />
                    {s.label}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {statusTotal ? Math.round((s.value / statusTotal) * 100) : 0}%
                  </p>
                </div>
              ))}
            </div>
            <Button asChild variant="outline" className="w-full">
              <Link to="/admin/enquiries">
                <MessageSquare />
                Manage Enquiries
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="min-w-0 rounded-lg shadow-none">
          <PanelHeader
            icon={Activity}
            title="Recent Activity"
            description="Latest enquiries, sign-ups and content updates"
          >
            <Button variant="ghost" size="sm" asChild>
              <Link to="/admin/enquiries">
                View enquiries
                <ArrowUpRight />
              </Link>
            </Button>
          </PanelHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Activity</TableHead>
                  <TableHead className="pr-5 text-right">When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell className="pl-5">
                        <Skeleton className="h-10 w-full" />
                      </TableCell>
                      <TableCell className="pr-5">
                        <Skeleton className="ml-auto h-4 w-12" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : (data?.activity ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2} className="py-12 text-center text-muted-foreground">
                      No recent activity.
                    </TableCell>
                  </TableRow>
                ) : (
                  (data?.activity ?? []).map((activity, i) => {
                    const Icon =
                      activity.kind === "enquiry"
                        ? MessageSquare
                        : activity.kind === "journal"
                          ? FileText
                          : activity.kind === "adventure"
                            ? Compass
                            : activity.kind === "destination"
                              ? MapPin
                              : activity.kind === "subscriber"
                                ? Mail
                                : Users;
                    return (
                      <TableRow key={i}>
                        <TableCell className="py-3 pl-5">
                          <div className="flex items-center gap-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                              <Icon className="size-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="break-words font-medium">{activity.title}</p>
                              <p className="mt-0.5 break-words text-xs text-muted-foreground">
                                {activity.subtitle}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap pr-5 text-right text-xs text-muted-foreground">
                          {formatRelative(activity.at)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <div className="min-w-0 space-y-6">
          <Card className="rounded-lg shadow-none">
            <PanelHeader
              icon={ListChecks}
              title="Needs Attention"
              description="Items waiting on you"
            >
              {attention.length > 0 && <Badge variant="secondary">{attention.length}</Badge>}
            </PanelHeader>
            <CardContent className="p-5">
              {isLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : attention.length === 0 ? (
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="size-5 shrink-0 text-success" />
                  <div>
                    <p className="text-sm font-medium">Everything is up to date</p>
                    <p className="mt-1 text-xs text-muted-foreground">No outstanding items.</p>
                  </div>
                </div>
              ) : (
                <ul className="divide-y">
                  {attention.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <AlertTriangle className="size-4 shrink-0 text-warning" />
                      <span className="min-w-0 flex-1 text-sm">{item.label}</span>
                      <Button asChild size="sm" variant="ghost" className="shrink-0">
                        <Link to={item.to as any}>
                          {item.actionText}
                          <ArrowUpRight />
                        </Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-lg shadow-none">
            <PanelHeader
              icon={LayoutList}
              title="Content"
              description="Everything on your website"
            />
            <CardContent className="p-2">
              <ul>
                {content.map((item) => (
                  <li key={item.label}>
                    <Link
                      to={item.to as any}
                      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <item.icon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                      <span className="hidden text-xs text-muted-foreground sm:inline">
                        {item.detail}
                      </span>
                      <span className="w-8 text-right font-semibold tabular-nums">
                        {isLoading ? "…" : (item.value ?? "—")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
