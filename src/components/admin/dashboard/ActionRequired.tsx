import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Info,
  ListChecks,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttentionItem } from "@/lib/dashboard-summary";
import { AdminLink } from "./AdminLink";
import { DashboardPanel } from "./DashboardPanel";

const SEVERITY = {
  urgent: { label: "Urgent", icon: AlertCircle, tone: "text-destructive" },
  review: { label: "Needs review", icon: TriangleAlert, tone: "text-warning" },
  info: { label: "For information", icon: Info, tone: "text-muted-foreground" },
} as const;

export function ActionRequired({
  items,
  className,
}: {
  /** Undefined while the list has not loaded. */
  items: AttentionItem[] | undefined;
  className?: string;
}) {
  return (
    <DashboardPanel
      icon={ListChecks}
      title="Action Required"
      description="What needs your attention now"
      className={className}
      action={items?.length ? <Badge variant="secondary">{items.length}</Badge> : null}
    >
      {!items ? (
        <Skeleton className="h-40 w-full" />
      ) : items.length === 0 ? (
        <div className="flex items-center gap-3">
          <CheckCircle2 className="size-5 shrink-0 text-success" />
          <div>
            <p className="text-sm font-medium">Everything is up to date</p>
            <p className="mt-1 text-xs text-muted-foreground">No outstanding items.</p>
          </div>
        </div>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <ActionItem key={item.id} item={item} />
          ))}
        </ul>
      )}
    </DashboardPanel>
  );
}

function ActionItem({ item }: { item: AttentionItem }) {
  const severity = SEVERITY[item.severity];
  return (
    <li className="py-3.5 first:pt-0 last:pb-0">
      <Collapsible>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
          <severity.icon className={`mt-0.5 size-4 ${severity.tone}`} aria-label={severity.label} />
          <div className="min-w-0">
            <p className="text-sm font-medium">
              <span className="tabular-nums">{item.count}</span>{" "}
              {item.title.charAt(0).toLowerCase()}
              {item.title.slice(1)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
            {item.records.length > 0 && (
              <CollapsibleTrigger className="group mt-1.5 flex items-center gap-1 rounded-sm py-1 text-xs font-medium text-primary outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
                <span className="group-data-[state=open]:hidden">Show which</span>
                <span className="hidden group-data-[state=open]:inline">Hide list</span>
                <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" />
              </CollapsibleTrigger>
            )}
          </div>
          <Button asChild size="sm" variant="outline">
            <AdminLink to={item.to} aria-label={`${item.actionText}: ${item.title}`}>
              {item.actionText}
            </AdminLink>
          </Button>
        </div>
        <CollapsibleContent>
          <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto rounded-md border p-1">
            {item.records.map((record) => (
              <li key={record.to}>
                <AdminLink
                  to={record.to}
                  className="block rounded-sm px-2.5 py-2 outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="block text-sm font-medium">{record.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {record.detail}
                  </span>
                </AdminLink>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}
