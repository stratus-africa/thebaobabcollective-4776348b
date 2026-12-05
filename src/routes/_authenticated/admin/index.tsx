import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { adminDashboard } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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

function Dashboard() {
  const fn = useServerFn(adminDashboard);
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => fn(),
    staleTime: 30_000,
  });
  const stats = [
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
      label: "Enquiries",
      value: data?.enquiries,
      detail: `${data?.unhandled_enquiries ?? 0} unanswered`,
      icon: MessageSquare,
      to: "/admin/enquiries",
    },
    {
      label: "Subscribers",
      value: data?.subscribers,
      detail: "Newsletter list",
      icon: Mail,
      to: "/admin/subscribers",
    },
  ];
  const content = [
    ...stats.slice(0, 5),
    {
      label: "FAQs",
      value: data?.total_faqs,
      detail: "Help & answers",
      icon: HelpCircle,
      to: "/admin/content/faqs",
    },
  ];
  const attention = data?.needsAttention ?? [];
  return (
    <div className="mx-auto w-full max-w-[1800px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-sm text-muted-foreground">The Baobab Collective</p>
          <h1 className="text-3xl font-semibold">Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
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
              New adventure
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
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="content">Content</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
            {stats.map((stat) => (
              <Card key={stat.label} className="rounded-lg shadow-none">
                <CardHeader className="flex-row items-center justify-between space-y-0 p-4 pb-3">
                  <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
                  <stat.icon className="size-4 shrink-0 text-muted-foreground" />
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  {isLoading ? (
                    <Skeleton className="mb-2 h-8 w-12" />
                  ) : (
                    <p className="text-3xl font-semibold tabular-nums">{stat.value ?? "—"}</p>
                  )}
                  <Button
                    asChild
                    variant="link"
                    className="mt-1 h-auto justify-start p-0 text-xs text-muted-foreground"
                  >
                    <Link to={stat.to as any}>
                      {stat.detail}
                      <ArrowUpRight className="size-3" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <section className="min-w-0">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Recent activity</h2>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/admin/enquiries">
                    View enquiries
                    <ArrowUpRight />
                  </Link>
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Activity</TableHead>
                    <TableHead className="text-right">When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }, (_, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <Skeleton className="h-10 w-full" />
                        </TableCell>
                        <TableCell>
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
                          <TableCell className="py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-background">
                                <Icon className="size-4 text-muted-foreground" />
                              </span>
                              <div className="min-w-0">
                                <p className="break-words font-medium">{activity.title}</p>
                                <p className="mt-0.5 break-words text-xs text-muted-foreground">
                                  {activity.subtitle}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right text-xs text-muted-foreground">
                            {formatRelative(activity.at)}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </section>
            <div className="space-y-6">
              <section>
                <div className="mb-4 flex items-center gap-2">
                  <h2 className="text-lg font-semibold">Needs attention</h2>
                  {attention.length > 0 && <Badge variant="secondary">{attention.length}</Badge>}
                </div>
                {isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : attention.length === 0 ? (
                  <div className="flex items-center gap-3 border-y py-5">
                    <CheckCircle2 className="size-5 text-success" />
                    <div>
                      <p className="text-sm font-medium">Everything is up to date</p>
                      <p className="mt-1 text-xs text-muted-foreground">No outstanding items.</p>
                    </div>
                  </div>
                ) : (
                  <ul className="divide-y border-y">
                    {attention.map((item) => (
                      <li key={item.id} className="flex items-center gap-3 py-3">
                        <AlertTriangle className="size-4 shrink-0 text-warning" />
                        <span className="min-w-0 flex-1 text-sm">{item.label}</span>
                        <Button asChild size="sm" variant="ghost">
                          <Link to={item.to as any}>
                            {item.actionText}
                            <ArrowUpRight />
                          </Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section>
                <h2 className="mb-4 text-lg font-semibold">Quick actions</h2>
                <div className="grid gap-2">
                  {content.slice(0, 5).map((item) => (
                    <Button
                      key={item.label}
                      asChild
                      variant="outline"
                      className="h-11 justify-start bg-background"
                    >
                      <Link to={item.to as any}>
                        <item.icon className="text-muted-foreground" />
                        <span className="flex-1">{item.label}</span>
                        <ArrowUpRight className="text-muted-foreground" />
                      </Link>
                    </Button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="content">
          <section>
            <h2 className="mb-4 text-lg font-semibold">Content overview</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Collection</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Items</TableHead>
                  <TableHead className="text-right">Manage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {content.map((item) => (
                  <TableRow key={item.label}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-2">
                        <item.icon className="size-4 text-muted-foreground" />
                        {item.label}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{item.detail}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {isLoading ? "…" : (item.value ?? "—")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="ghost" size="icon">
                        <Link to={item.to as any} aria-label={`Manage ${item.label}`}>
                          <ArrowUpRight />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
