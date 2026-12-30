import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Eye,
  GripVertical,
  ImageOff,
  MoreHorizontal,
  Pencil,
  Search,
  Star,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { FormattedText } from "@/components/site/FormattedText";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { adminBulkContent, adminListContent, type BulkAction } from "@/lib/content-admin.functions";
import {
  SORTS,
  STATUS_LABELS,
  filterContent,
  pageOf,
  statusesFor,
  type ContentItem,
  type ContentKind,
  type ContentSearch,
  type ContentSort,
  type ContentStatus,
} from "@/lib/content-items";
import { cn } from "@/lib/utils";
import { openPreview } from "./open-preview";
import { useRefreshContent } from "./use-refresh-content";

const STATUS_DOTS: Record<ContentStatus, string> = {
  published: "bg-chart-green",
  draft: "bg-chart-amber",
  scheduled: "bg-chart-blue",
  archived: "bg-chart-slate",
};

export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  return (
    <Badge variant="outline" className="gap-1.5 whitespace-nowrap font-medium">
      <span className={cn("size-2 rounded-full", STATUS_DOTS[status])} />
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function Completeness({ percent, missing }: { percent: number; missing: string[] }) {
  return (
    <div className="min-w-0 text-xs">
      <div className="flex items-center gap-2">
        <div
          role="progressbar"
          aria-label="Content completeness"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn("h-full rounded-full", percent < 60 ? "bg-chart-amber" : "bg-primary")}
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="font-medium tabular-nums">{percent}% complete</span>
      </div>
      {missing.length > 0 && (
        <p className="mt-1 text-muted-foreground">
          Missing: {missing.slice(0, 3).join(", ")}
          {missing.length > 3 && ` and ${missing.length - 3} more`}
        </p>
      )}
    </div>
  );
}

/** Small version of a photo. Says so when the file behind it no longer exists. */
function Thumbnail({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return (
      <div className="flex h-16 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-md border bg-muted text-center text-[11px] text-muted-foreground">
        <ImageOff className="size-4" />
        {src ? "Photo missing" : "No photo"}
      </div>
    );
  }
  return (
    <img
      src={src.startsWith("/api/public/media/") ? `${src.split("?")[0]}?w=320` : src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-16 w-24 shrink-0 rounded-md border bg-muted object-cover"
    />
  );
}

const DONE: Record<BulkAction, string> = {
  publish: "published",
  unpublish: "moved to drafts",
  archive: "archived",
  delete: "deleted",
};
const EMPTY: ContentItem[] = [];

export function ContentManager({
  kind,
  search,
  onSearch,
  onEdit,
  singular,
  plural,
  groupLabel,
  defaultSort = "order",
  rowActions,
  onMove,
  deleteNote,
}: {
  kind: ContentKind;
  search: ContentSearch;
  onSearch: (search: ContentSearch) => void;
  onEdit: (item: ContentItem) => void;
  singular: string;
  plural: string;
  /** Name of the grouping filter, such as "Region". Left out when there is nothing to group by. */
  groupLabel?: string;
  defaultSort?: ContentSort;
  /** Extra menu entries for one row. `position` is its place in the full display order. */
  rowActions?: (item: ContentItem, position: number, total: number) => ReactNode;
  /** Enables dragging rows while the list shows the plain display order. */
  onMove?: (item: ContentItem, to: number) => void;
  /** Extra warning for some deletions. */
  deleteNote?: (items: ContentItem[]) => string | null;
}) {
  const load = useServerFn(adminListContent);
  const runBulk = useServerFn(adminBulkContent);
  const refresh = useRefreshContent();
  const query = useQuery({
    queryKey: ["admin", "content", kind],
    queryFn: () => load({ data: { kind } }),
  });
  const items = query.data ?? EMPTY;

  const [selected, setSelected] = useState<string[]>([]);
  const [deleting, setDeleting] = useState<ContentItem[]>([]);
  const [preview, setPreview] = useState<ContentItem | null>(null);
  const [dragged, setDragged] = useState<ContentItem | null>(null);

  const change = useMutation({
    mutationFn: (input: { action: BulkAction; ids: string[] }) =>
      runBulk({ data: { kind, ...input } }),
    onSuccess: async ({ changed }, { action, ids }) => {
      setDeleting([]);
      setSelected((current) => current.filter((id) => !ids.includes(id)));
      await refresh();
      if (changed < ids.length) {
        toast.warning(`${changed} of ${ids.length} ${DONE[action]}. The rest no longer exist.`);
      } else {
        toast.success(`${changed} ${changed === 1 ? singular : plural} ${DONE[action]}`);
      }
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The change could not be saved."),
  });

  const statuses = statusesFor(kind);
  const found = filterContent(items, search, defaultSort);
  const { page, pages, start, rows } = pageOf(found, Number(search.page));
  const groups = [...new Set(items.map((i) => i.group).filter(Boolean))].sort();
  const hasFeatured = items.some((i) => i.featured !== null);
  const hasCompleteness = items.some((i) => i.completeness !== null);
  const sort = search.sort && search.sort in SORTS ? search.sort : defaultSort;
  const filtered = Boolean(search.q || search.status || search.group || search.only);
  const canDrag = Boolean(onMove) && sort === "order" && !filtered && !change.isPending;
  const positions = new Map([...items].sort((a, b) => a.order - b.order).map((i, n) => [i.id, n]));

  const chosen = items.filter((i) => selected.includes(i.id));
  const pageIds = rows.map((r) => r.id);
  const onPage = pageIds.filter((id) => selected.includes(id)).length;

  // Typing is kept locally and applied once it pauses.
  const [text, setText] = useState(search.q ?? "");
  useEffect(() => setText(search.q ?? ""), [search.q]);
  const latest = useRef({ search, onSearch });
  latest.current = { search, onSearch };
  useEffect(() => {
    const timer = setTimeout(() => {
      const { search: now, onSearch: apply } = latest.current;
      const q = text.trim();
      if (q !== (now.q ?? "")) apply({ ...now, q: q || undefined, page: undefined });
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);
  const filter = (patch: ContentSearch) => onSearch({ ...search, page: undefined, ...patch });

  const showPreview = (item: ContentItem) => {
    if (item.path) void openPreview(kind, item.path, item.status);
    else setPreview(item);
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
        {[undefined, ...statuses].map((status) => (
          <Button
            key={status ?? "all"}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={search.status === status}
            onClick={() => filter({ status })}
            className={cn(
              "gap-2 font-medium",
              search.status === status && "border-primary bg-accent text-primary hover:bg-accent",
            )}
          >
            {status && <span className={cn("size-2 rounded-full", STATUS_DOTS[status])} />}
            {status ? STATUS_LABELS[status] : "All"}
            <span className="tabular-nums text-muted-foreground">
              {query.data ? items.filter((i) => !status || i.status === status).length : "–"}
            </span>
          </Button>
        ))}
      </div>

      <div className="grid gap-3 rounded-lg border bg-background p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="content-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="content-search"
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Search ${plural}`}
              className="pl-9"
            />
          </div>
        </div>
        {groupLabel && (
          <Filter
            id="content-group"
            label={groupLabel}
            value={search.group}
            any="All"
            options={groups.map((g) => [g, g.charAt(0).toUpperCase() + g.slice(1)])}
            onChange={(group) => filter({ group })}
          />
        )}
        {(hasFeatured || hasCompleteness) && (
          <Filter
            id="content-only"
            label="Show"
            value={search.only}
            any="Everything"
            options={[
              ...(hasFeatured ? [["featured", "Featured only"] as [string, string]] : []),
              ...(hasCompleteness ? [["missing", "Missing content"] as [string, string]] : []),
            ]}
            onChange={(only) => filter({ only })}
          />
        )}
        <Filter
          id="content-sort"
          label="Sort by"
          value={sort}
          options={Object.entries(SORTS).filter(([key]) => key !== "incomplete" || hasCompleteness)}
          onChange={(next) => filter({ sort: next === defaultSort ? undefined : next })}
        />
        {filtered && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-fit"
            onClick={() => {
              setText("");
              onSearch({ sort: search.sort });
            }}
          >
            <X />
            Clear filters
          </Button>
        )}
      </div>

      {query.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <span>The list could not be loaded.</span>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : !query.data ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-background">
          <div className="flex min-h-14 flex-wrap items-center gap-2 border-b bg-muted/40 px-4 py-2.5 text-sm">
            <label className="flex items-center gap-3">
              <Checkbox
                aria-label="Select all on this page"
                disabled={!rows.length || change.isPending}
                checked={onPage === 0 ? false : onPage === rows.length ? true : "indeterminate"}
                onCheckedChange={(on) =>
                  setSelected((current) => [
                    ...current.filter((id) => !pageIds.includes(id)),
                    ...(on === true ? pageIds : []),
                  ])
                }
              />
              <span role="status">
                {chosen.length ? `${chosen.length} selected` : "Select this page"}
              </span>
            </label>
            {chosen.length > 0 && (
              <div className="flex flex-wrap gap-2 sm:ml-auto">
                {(
                  [
                    ["publish", "Publish", Upload],
                    ["unpublish", "Unpublish", Undo2],
                    ...(statuses.includes("archived")
                      ? [["archive", "Archive", Archive] as const]
                      : []),
                  ] as const
                ).map(([action, label, Icon]) => (
                  <Button
                    key={action}
                    size="sm"
                    variant="outline"
                    disabled={change.isPending}
                    onClick={() => change.mutate({ action, ids: chosen.map((i) => i.id) })}
                  >
                    <Icon />
                    {label}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={change.isPending}
                  onClick={() => setDeleting(chosen)}
                >
                  <Trash2 />
                  Delete
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
                  Clear
                </Button>
              </div>
            )}
          </div>

          {rows.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">
              {filtered ? `No ${plural} match these filters.` : `No ${plural} yet.`}
            </p>
          ) : (
            <ul className="divide-y">
              {rows.map((item) => (
                <li
                  key={item.id}
                  draggable={canDrag}
                  onDragStart={() => setDragged(item)}
                  onDragEnd={() => setDragged(null)}
                  onDragOver={(e) => canDrag && dragged && e.preventDefault()}
                  onDrop={() => {
                    if (dragged && dragged.id !== item.id) {
                      onMove?.(dragged, positions.get(item.id) ?? 0);
                    }
                    setDragged(null);
                  }}
                  className={cn(
                    "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 p-4 lg:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1fr)_auto] lg:items-center",
                    dragged?.id === item.id && "opacity-40",
                    selected.includes(item.id) && "bg-accent/40",
                  )}
                >
                  <div className="flex items-center gap-2">
                    {canDrag && (
                      <GripVertical
                        aria-hidden="true"
                        className="hidden size-4 cursor-grab text-muted-foreground lg:block"
                      />
                    )}
                    <Checkbox
                      aria-label={`Select ${item.title}`}
                      disabled={change.isPending}
                      checked={selected.includes(item.id)}
                      onCheckedChange={(on) =>
                        setSelected((current) =>
                          on === true
                            ? [...current, item.id]
                            : current.filter((id) => id !== item.id),
                        )
                      }
                    />
                  </div>
                  <div className="flex min-w-0 items-center gap-4">
                    {item.body === null && <Thumbnail src={item.image} />}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="block max-w-full break-words text-left text-sm font-semibold outline-hidden hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {item.title || "Untitled"}
                      </button>
                      {item.subtitle && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="col-start-2 min-w-0 space-y-2 lg:col-start-auto">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ContentStatusBadge status={item.status} />
                      {item.featured && (
                        <Badge variant="outline" className="gap-1 font-medium">
                          <Star className="size-3 fill-primary text-primary" />
                          Featured
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {item.status === "scheduled" && item.scheduledAt
                          ? `Goes live ${formatWhen(item.scheduledAt)}`
                          : item.updatedAt
                            ? `Updated ${formatDate(item.updatedAt)}`
                            : "No update date"}
                      </span>
                    </div>
                    {item.completeness && <Completeness {...item.completeness} />}
                  </div>
                  <div className="col-start-2 flex items-center gap-1.5 lg:col-start-auto">
                    <Button size="sm" variant="outline" onClick={() => onEdit(item)}>
                      <Pencil />
                      Edit
                    </Button>
                    {(item.path || item.body !== null) && (
                      <Button size="sm" variant="outline" onClick={() => showPreview(item)}>
                        <Eye />
                        Preview
                      </Button>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`More actions for ${item.title}`}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {item.status !== "published" && (
                          <DropdownMenuItem
                            onClick={() => change.mutate({ action: "publish", ids: [item.id] })}
                          >
                            <Upload />
                            Publish
                          </DropdownMenuItem>
                        )}
                        {item.status !== "draft" && (
                          <DropdownMenuItem
                            onClick={() => change.mutate({ action: "unpublish", ids: [item.id] })}
                          >
                            <Undo2 />
                            {item.status === "published" ? "Unpublish" : "Move to drafts"}
                          </DropdownMenuItem>
                        )}
                        {statuses.includes("archived") && item.status !== "archived" && (
                          <DropdownMenuItem
                            onClick={() => change.mutate({ action: "archive", ids: [item.id] })}
                          >
                            <Archive />
                            Archive
                          </DropdownMenuItem>
                        )}
                        {rowActions?.(item, positions.get(item.id) ?? 0, items.length)}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setDeleting([item])}
                        >
                          <Trash2 />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {query.data && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <p>
            {found.length === 0
              ? `0 ${plural}`
              : `Showing ${start + 1} to ${start + rows.length} of ${found.length}`}
            {canDrag && items.length > 1 && (
              <span className="hidden lg:inline">. Drag rows to change their order.</span>
            )}
          </p>
          {pages > 1 && (
            <nav aria-label="Pages" className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() =>
                  onSearch({ ...search, page: page > 2 ? String(page - 1) : undefined })
                }
              >
                <ChevronLeft />
                Previous
              </Button>
              <span className="tabular-nums">
                Page {page} of {pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pages}
                onClick={() => onSearch({ ...search, page: String(page + 1) })}
              >
                Next
                <ChevronRight />
              </Button>
            </nav>
          )}
        </div>
      )}

      <AlertDialog
        open={deleting.length > 0}
        onOpenChange={(open) => !open && !change.isPending && setDeleting([])}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete{" "}
              {deleting.length === 1 ? `"${deleting[0]?.title}"` : `${deleting.length} ${plural}`}?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  This removes {deleting.length === 1 ? "it" : "them"} from your website for good
                  and cannot be undone. To hide something and keep it, unpublish it instead.
                </p>
                {deleting.length > 1 && (
                  <ul className="max-h-40 list-disc overflow-y-auto pl-5">
                    {deleting.map((i) => (
                      <li key={i.id}>{i.title}</li>
                    ))}
                  </ul>
                )}
                {deleteNote?.(deleting) && <p>{deleteNote(deleting)}</p>}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={change.isPending}>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={change.isPending}
              onClick={() => change.mutate({ action: "delete", ids: deleting.map((i) => i.id) })}
            >
              {change.isPending ? "Deleting…" : "Delete permanently"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{preview?.title}</DialogTitle>
            <DialogDescription>
              {preview && STATUS_LABELS[preview.status]}
              {kind === "testimonials" && preview ? `. ${preview.subtitle}` : ""}
            </DialogDescription>
          </DialogHeader>
          <FormattedText
            value={preview?.body}
            className="max-h-[60vh] overflow-y-auto text-sm leading-relaxed"
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

function Filter({
  id,
  label,
  value,
  any,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string | undefined;
  /** Label of the choice that applies no filter. */
  any?: string;
  options: [string, string][];
  onChange: (value: string | undefined) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value ?? "__any__"}
        onValueChange={(v) => onChange(v === "__any__" ? undefined : v)}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {any && <SelectItem value="__any__">{any}</SelectItem>}
          {options.map(([key, name]) => (
            <SelectItem key={key} value={key}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
