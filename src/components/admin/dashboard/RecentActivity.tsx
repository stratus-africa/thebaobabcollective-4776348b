import {
  Activity,
  CalendarCheck,
  Compass,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Plane,
  Settings,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { DashboardActivity } from "@/lib/dashboard.functions";
import { AdminLink } from "./AdminLink";
import { DashboardPanel } from "./DashboardPanel";

const KINDS = {
  booking: { label: "Booking", icon: CalendarCheck },
  enquiry: { label: "Enquiry", icon: MessageSquare },
  private: { label: "Private travel", icon: Plane },
  journal: { label: "Journal", icon: FileText },
  adventure: { label: "Adventure", icon: Compass },
  destination: { label: "Destination", icon: MapPin },
  subscriber: { label: "Subscriber", icon: Mail },
  settings: { label: "Website", icon: Settings },
} as const;

const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function RecentActivity({
  items,
  className,
}: {
  items: DashboardActivity[] | undefined;
  className?: string;
}) {
  return (
    <DashboardPanel
      icon={Activity}
      title="Recent Activity"
      description="Latest customer requests and website changes"
      className={className}
      contentClassName="p-2"
    >
      {!items ? (
        <Skeleton className="m-3 h-64" />
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No recent activity.</p>
      ) : (
        <ul className="divide-y">
          {items.map((item) => {
            const kind = KINDS[item.kind];
            const body = (
              <>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                  <kind.icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium">{item.title}</span>
                  <span className="mt-0.5 block break-words text-xs text-muted-foreground">
                    {item.subtitle}
                  </span>
                  <time
                    dateTime={item.at}
                    className="mt-1 block text-xs text-muted-foreground sm:hidden"
                  >
                    {dateTime.format(new Date(item.at))}
                  </time>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant="secondary" className="font-normal">
                    {kind.label}
                  </Badge>
                  <time
                    dateTime={item.at}
                    className="hidden text-xs text-muted-foreground sm:block"
                  >
                    {dateTime.format(new Date(item.at))}
                  </time>
                </span>
              </>
            );
            const rowClass = "flex items-center gap-3 rounded-md px-3 py-3";
            return (
              <li key={`${item.kind}-${item.title}-${item.at}`}>
                {item.to ? (
                  <AdminLink
                    to={item.to}
                    className={`${rowClass} outline-hidden transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`}
                  >
                    {body}
                  </AdminLink>
                ) : (
                  <div className={rowClass}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DashboardPanel>
  );
}
