import { ArrowRight, Compass, Eye, MapPin, MessageSquare, type LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { DashboardData } from "@/lib/dashboard.functions";
import { AdminLink } from "./AdminLink";

type SummaryCard = {
  label: string;
  icon: LucideIcon;
  tone: string;
  value: number | undefined;
  rows: [string, number | undefined][];
  note?: string;
  link?: { to: string; label: string };
};

export function SummaryCards({ data, loading }: { data?: DashboardData; loading: boolean }) {
  const cards: SummaryCard[] = [
    {
      label: "Total Enquiries",
      icon: MessageSquare,
      tone: "border-stat-amber-border bg-linear-to-br from-stat-amber to-background text-stat-amber-fg",
      value: data?.enquiries.total,
      rows: [
        ["New, unanswered", data?.enquiries.new],
        ["Contacted", data?.enquiries.contacted],
        ["Confirmed", data?.enquiries.confirmed],
        ["Unresolved", data?.enquiries.unresolved],
      ],
      link: { to: "/admin/enquiries", label: "Manage enquiries" },
    },
    {
      label: "Website Visits",
      icon: Eye,
      tone: "border-stat-teal-border bg-linear-to-br from-stat-teal to-background text-stat-teal-fg",
      value: data?.visits,
      rows: [],
      note: "All visits recorded since counting began. One person can visit more than once, and daily history isn't recorded, so no trend is shown.",
    },
    {
      label: "Total Adventures",
      icon: Compass,
      tone: "border-stat-green-border bg-linear-to-br from-stat-green to-background text-stat-green-fg",
      value: data?.adventures.total,
      rows: [
        ["Published", data?.adventures.published],
        ["Draft", data?.adventures.draft],
        ["Missing content", data?.adventures.needsUpdate],
      ],
      link: { to: "/admin/adventures", label: "Manage adventures" },
    },
    {
      label: "Total Destinations",
      icon: MapPin,
      tone: "border-stat-rose-border bg-linear-to-br from-stat-rose to-background text-stat-rose-fg",
      value: data?.destinations.total,
      rows: [
        ["Published", data?.destinations.published],
        ["Unpublished", data?.destinations.unpublished],
        ["Missing content", data?.destinations.incomplete],
      ],
      link: { to: "/admin/content/destinations", label: "Manage destinations" },
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <section
          key={card.label}
          aria-label={card.label}
          className={`flex min-w-0 flex-col rounded-lg border p-5 ${card.tone}`}
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-sm font-medium">{card.label}</h2>
            <card.icon className="size-6 shrink-0" strokeWidth={1.6} />
          </div>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-16" />
          ) : (
            <p className="mt-1 text-3xl font-bold tabular-nums">
              {card.value?.toLocaleString() ?? "—"}
            </p>
          )}
          {card.note && (
            <p className="mt-3 text-xs leading-relaxed text-foreground/75">{card.note}</p>
          )}
          {card.rows.length > 0 && (
            <dl className="mt-3 space-y-1.5 text-xs text-foreground/75">
              {card.rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt>{label}</dt>
                  <dd className="font-semibold tabular-nums text-foreground">
                    {loading ? "…" : (value ?? "—")}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {card.link && (
            <AdminLink
              to={card.link.to}
              className="mt-auto flex w-fit items-center gap-1.5 rounded-sm pt-4 text-xs font-medium outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              {card.link.label}
              <ArrowRight className="size-3.5" />
            </AdminLink>
          )}
        </section>
      ))}
    </div>
  );
}
