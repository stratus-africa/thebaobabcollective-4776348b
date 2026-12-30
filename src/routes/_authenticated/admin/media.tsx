import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Images,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminLink } from "@/components/admin/dashboard/AdminLink";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { adminUploadImage } from "@/lib/admin.functions";
import { pageOf } from "@/lib/content-items";
import { adminDeleteUnusedMedia, adminMediaLibrary } from "@/lib/media-admin.functions";
import {
  MEDIA_SORTS,
  fileType,
  filterMedia,
  type LibraryItem,
  type MediaSort,
} from "@/lib/media-library";
import { toggleMediaSelection } from "@/lib/media-selection";
import { getSiteSettings, saveSiteSettings } from "@/lib/site-settings.functions";
import { cn } from "@/lib/utils";
import { resolveWatermarkPolicy } from "@/lib/watermark";

export const Route = createFileRoute("/_authenticated/admin/media")({
  head: () => ({ meta: [{ title: "Media Library | The Baobab Collective Admin" }] }),
  component: MediaLibraryAdmin,
});

const ACCEPTED = /^image\/(png|jpe?g|webp|gif|avif)$/i;
const LARGE_FILE = 1024 * 1024;
const PAGE_SIZES = [12, 24, 48, 96];
const NO_ITEMS: LibraryItem[] = [];

function humanSize(bytes: number) {
  if (!bytes) return "Unknown size";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const images = (n: number) => `${n} ${n === 1 ? "image" : "images"}`;

function MediaLibraryAdmin() {
  const load = useServerFn(adminMediaLibrary);
  const uploadFn = useServerFn(adminUploadImage);
  const deleteFn = useServerFn(adminDeleteUnusedMedia);
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "media", "full-library"], queryFn: () => load() });
  const all = query.data ?? NO_ITEMS;

  const fileInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<MediaSort>("newest");
  const [type, setType] = useState("all");
  const [use, setUse] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [wantedPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<LibraryItem[]>([]);

  const found = useMemo(
    () => filterMedia(all, { search, type, use, sort }),
    [all, search, type, use, sort],
  );
  const { page, pages, start, rows } = pageOf(found, wantedPage, pageSize);
  const types = [...new Set(all.map(fileType))].sort();
  const chosen = all.filter((item) => selected.includes(item.path));
  const onPage = rows.filter((item) => selected.includes(item.path)).length;
  const details = all.find((item) => item.path === openPath) ?? null;
  const removable = confirming.filter((item) => item.usedIn.length === 0);
  const blocked = confirming.filter((item) => item.usedIn.length > 0);

  const remove = useMutation({
    mutationFn: (paths: string[]) => deleteFn({ data: { paths } }),
    onSuccess: async ({ deleted, inUse, failed }) => {
      setConfirming([]);
      setSelected((paths) => paths.filter((path) => !deleted.includes(path)));
      if (openPath && deleted.includes(openPath)) setOpenPath(null);
      await qc.invalidateQueries({ queryKey: ["admin", "media"] });
      if (deleted.length) toast.success(`${images(deleted.length)} deleted`);
      if (inUse.length)
        toast.warning(`${images(inUse.length)} kept because your website uses them`);
      if (failed.length) toast.error(`${images(failed.length)} could not be deleted`);
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "The images could not be deleted."),
  });

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    let done = 0;
    for (const file of Array.from(files)) {
      if (!ACCEPTED.test(file.type)) {
        toast.error(`${file.name}: this file type is not supported.`);
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast.error(`${file.name} is larger than 8 MB.`);
        continue;
      }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (const byte of bytes) binary += String.fromCharCode(byte);
        await uploadFn({
          data: { filename: file.name, contentType: file.type, base64: btoa(binary) },
        });
        done += 1;
      } catch {
        toast.error(`${file.name} could not be uploaded. Please try again.`);
      }
    }
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
    if (done) {
      toast.success(`${images(done)} uploaded`);
      await qc.invalidateQueries({ queryKey: ["admin", "media"] });
    }
  };

  const select = (paths: string[], on: boolean) =>
    setSelected((current) => toggleMediaSelection(current, paths, on));
  const firstPage =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  return (
    <div className="space-y-4 pb-8">
      <AdminPageHeader
        icon={Images}
        title="Media Library"
        description={
          query.data
            ? `${images(all.length)}, ${all.filter((i) => !i.usedIn.length).length} not used on your website.`
            : "The photos available to your website."
        }
      >
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          multiple
          className="hidden"
          aria-label="Choose images to upload"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <Button disabled={uploading} onClick={() => fileInput.current?.click()}>
          {uploading ? <Loader2 className="animate-spin" /> : <Upload />}
          {uploading ? "Uploading…" : "Upload Media"}
        </Button>
      </AdminPageHeader>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-lg border-2 border-dashed bg-background p-5 text-center text-sm text-muted-foreground",
          dragOver && "border-primary bg-accent text-primary",
        )}
      >
        Drop images here to upload them. PNG, JPG, WEBP, GIF or AVIF, up to 8 MB each.
      </div>

      <div className="grid gap-3 rounded-lg border bg-background p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))_auto] lg:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="media-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="media-search"
              type="search"
              value={search}
              placeholder="File name"
              className="pl-9"
              onChange={(e) => firstPage(setSearch)(e.target.value)}
            />
          </div>
        </div>
        <Choice
          id="media-type"
          label="File type"
          value={type}
          options={[["all", "All types"], ...types.map((t) => [t, t] as [string, string])]}
          onChange={firstPage(setType)}
        />
        <Choice
          id="media-use"
          label="Used on website"
          value={use}
          options={[
            ["all", "All images"],
            ["used", "In use"],
            ["unused", "Not used"],
          ]}
          onChange={firstPage(setUse)}
        />
        <Choice
          id="media-sort"
          label="Sort by"
          value={sort}
          options={Object.entries(MEDIA_SORTS)}
          onChange={(v) => firstPage(setSort)(v as MediaSort)}
        />
        <Choice
          id="media-size"
          label="Per page"
          value={String(pageSize)}
          options={PAGE_SIZES.map((n) => [String(n), String(n)])}
          onChange={(v) => firstPage(setPageSize)(Number(v))}
        />
        <div role="group" aria-label="View" className="flex gap-1">
          {(
            [
              ["grid", "Grid view", LayoutGrid],
              ["list", "List view", List],
            ] as const
          ).map(([key, label, Icon]) => (
            <Button
              key={key}
              type="button"
              variant="outline"
              size="icon"
              aria-label={label}
              title={label}
              aria-pressed={view === key}
              className={cn(view === key && "border-primary bg-accent text-primary")}
              onClick={() => setView(key)}
            >
              <Icon />
            </Button>
          ))}
        </div>
      </div>

      {query.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <span>Your images could not be loaded.</span>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-lg border bg-background px-4 py-2.5 text-sm">
            <label className="flex items-center gap-3">
              <Checkbox
                aria-label="Select all images on this page"
                disabled={!rows.length || remove.isPending}
                checked={onPage === 0 ? false : onPage === rows.length ? true : "indeterminate"}
                onCheckedChange={(on) =>
                  select(
                    rows.map((i) => i.path),
                    on === true,
                  )
                }
              />
              <span role="status">
                {chosen.length ? `${chosen.length} selected` : "Select this page"}
              </span>
            </label>
            {chosen.length > 0 && (
              <div className="flex gap-2 sm:ml-auto">
                <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
                  Clear selection
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={remove.isPending}
                  onClick={() => setConfirming(chosen)}
                >
                  <Trash2 />
                  Delete selected
                </Button>
              </div>
            )}
          </div>

          {query.isPending ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {Array.from({ length: 12 }, (_, i) => (
                <Skeleton key={i} className="aspect-square" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-background p-10 text-center text-sm text-muted-foreground">
              {all.length ? "No images match these filters." : "Your Media Library is empty."}
            </p>
          ) : view === "grid" ? (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {rows.map((item) => (
                <li
                  key={item.path}
                  className={cn(
                    "relative overflow-hidden rounded-lg border bg-background",
                    selected.includes(item.path) && "ring-2 ring-primary",
                  )}
                >
                  <button
                    type="button"
                    aria-label={`Open ${item.name}`}
                    onClick={() => setOpenPath(item.path)}
                    className="block w-full text-left outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <img
                      src={`${item.url}?w=320`}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full bg-muted object-cover"
                    />
                    <span className="block space-y-1 p-2.5 text-xs">
                      <span className="block truncate font-medium" title={item.name}>
                        {item.name}
                      </span>
                      <span className="flex items-center justify-between gap-2 text-muted-foreground">
                        {humanSize(item.size)}
                        <UseBadge item={item} />
                      </span>
                    </span>
                  </button>
                  <div className="absolute left-2 top-2 rounded bg-background p-1.5 shadow-sm">
                    <SelectBox item={item} selected={selected} onSelect={select} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y overflow-hidden rounded-lg border bg-background">
              {rows.map((item) => (
                <li
                  key={item.path}
                  className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 p-3 text-sm md:grid-cols-[auto_auto_minmax(0,1fr)_5rem_6rem_8rem_7rem]"
                >
                  <SelectBox item={item} selected={selected} onSelect={select} />
                  <img
                    src={`${item.url}?w=320`}
                    alt=""
                    loading="lazy"
                    className="h-12 w-16 rounded-md bg-muted object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setOpenPath(item.path)}
                    className="truncate text-left font-medium outline-hidden hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                    title={item.name}
                  >
                    {item.name}
                  </button>
                  <span className="hidden text-muted-foreground md:block">{fileType(item)}</span>
                  <span className="hidden text-muted-foreground md:block">
                    {humanSize(item.size)}
                  </span>
                  <span className="hidden text-muted-foreground md:block">
                    {formatDate(item.updated_at)}
                  </span>
                  <span className="col-start-3 md:col-start-auto">
                    <UseBadge item={item} />
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p>
              {found.length
                ? `Showing ${start + 1} to ${start + rows.length} of ${found.length}`
                : query.data && "0 images"}
            </p>
            {pages > 1 && (
              <nav aria-label="Image pages" className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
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
                  onClick={() => setPage(page + 1)}
                >
                  Next
                  <ChevronRight />
                </Button>
              </nav>
            )}
          </div>
        </>
      )}

      <Sheet open={details !== null} onOpenChange={(open) => !open && setOpenPath(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {details && (
            <ImageDetails
              key={details.path}
              item={details}
              onDelete={() => setConfirming([details])}
            />
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={confirming.length > 0}
        onOpenChange={(open) => !open && !remove.isPending && setConfirming([])}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {removable.length ? `Delete ${images(removable.length)}?` : "These images are in use"}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                {removable.length > 0 && (
                  <p>
                    {removable.length === 1 ? "It is" : "They are"} not used on your website. This
                    cannot be undone.
                  </p>
                )}
                {blocked.length > 0 && (
                  <>
                    <p>
                      {images(blocked.length)} will be kept, because your website still{" "}
                      {blocked.length === 1 ? "uses it" : "uses them"}. Replace the photo there
                      first:
                    </p>
                    <ul className="max-h-48 list-disc space-y-1 overflow-y-auto break-words pl-5">
                      {blocked.map((item) => (
                        <li key={item.path}>
                          <span className="font-medium text-foreground">{item.name}</span>:{" "}
                          {[...new Set(item.usedIn.map((u) => u.label))].join(", ")}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>
              {removable.length ? "Cancel" : "Close"}
            </AlertDialogCancel>
            {removable.length > 0 && (
              <Button
                variant="destructive"
                disabled={remove.isPending}
                onClick={() => remove.mutate(removable.map((i) => i.path))}
              >
                {remove.isPending ? "Deleting…" : "Delete permanently"}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function UseBadge({ item }: { item: LibraryItem }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap font-medium",
        item.usedIn.length ? "text-primary" : "text-muted-foreground",
      )}
    >
      {item.usedIn.length ? "In use" : "Not used"}
    </Badge>
  );
}

function SelectBox({
  item,
  selected,
  onSelect,
}: {
  item: LibraryItem;
  selected: string[];
  onSelect: (paths: string[], on: boolean) => void;
}) {
  return (
    <Checkbox
      aria-label={`Select ${item.name}`}
      checked={selected.includes(item.path)}
      onCheckedChange={(on) => onSelect([item.path], on === true)}
      className="block"
    />
  );
}

function ImageDetails({ item, onDelete }: { item: LibraryItem; onDelete: () => void }) {
  const qc = useQueryClient();
  const fetchSettings = useServerFn(getSiteSettings);
  const saveSettings = useServerFn(saveSiteSettings);
  const settings = useQuery({ queryKey: ["site-settings"], queryFn: () => fetchSettings() });
  const [dimensions, setDimensions] = useState<string | null>(null);

  useEffect(() => {
    const original = new Image();
    original.onload = () =>
      setDimensions(`${original.naturalWidth} × ${original.naturalHeight} pixels`);
    original.onerror = () => setDimensions("Unknown");
    original.src = item.url;
    return () => {
      original.onload = null;
      original.onerror = null;
    };
  }, [item.url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.url);
      toast.success("Image address copied");
    } catch {
      toast.error("The address could not be copied. Select it and copy it by hand.");
    }
  };

  const watermark = useMutation({
    mutationFn: async (enabled: boolean) => {
      const branding = settings.data?.branding ?? {};
      const overrides = { ...(branding.watermark_overrides ?? {}) };
      if (enabled === Boolean(branding.watermark_enabled)) delete overrides[item.path];
      else overrides[item.path] = { enabled };
      await saveSettings({
        data: {
          contact: settings.data?.contact ?? {},
          branding: { ...branding, watermark_overrides: overrides },
          currency: settings.data?.currency ?? { code: "USD", symbol: "$" },
        },
      });
      await qc.invalidateQueries({ queryKey: ["site-settings"] });
    },
    onSuccess: () => toast.success("Watermark setting saved"),
    onError: () => toast.error("The watermark setting could not be saved."),
  });

  const facts: [string, string][] = [
    ["File type", fileType(item)],
    ["File size", humanSize(item.size)],
    ["Dimensions", dimensions ?? "Checking…"],
    ["Uploaded", formatDate(item.updated_at)],
  ];

  return (
    <div className="space-y-5">
      <SheetHeader className="pr-8 text-left">
        <SheetTitle className="break-all text-base">{item.name}</SheetTitle>
        <SheetDescription className="break-all text-xs">{item.url}</SheetDescription>
      </SheetHeader>
      <img
        src={`${item.url}?w=960`}
        alt=""
        className="max-h-80 w-full rounded-md border bg-muted object-contain"
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => void copy()}>
          <Copy />
          Copy address
        </Button>
        <Button asChild size="sm" variant="outline">
          <a href={item.url} target="_blank" rel="noreferrer">
            <ExternalLink />
            Open full size
          </a>
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-destructive hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 />
          Delete
        </Button>
      </div>
      <dl className="space-y-2 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        {item.size > LARGE_FILE
          ? "This is a large file. Visitors usually get a smaller copy, but a file under 1 MB loads faster."
          : "Visitors usually get a smaller copy sized for their screen."}
      </p>
      <label className="flex items-center justify-between gap-4 rounded-md border p-3 text-sm">
        Watermark
        <Switch
          checked={resolveWatermarkPolicy(settings.data?.branding ?? null, item.path).enabled}
          disabled={!settings.data || watermark.isPending}
          onCheckedChange={(on) => watermark.mutate(on)}
        />
      </label>
      <section>
        <h3 className="mb-2 text-sm font-semibold">Where it is used</h3>
        {item.usedIn.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nowhere on your website.</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {item.usedIn.map((use, i) => (
              <li key={`${use.label}-${i}`}>
                {use.to ? (
                  <AdminLink to={use.to} className="text-primary hover:underline">
                    {use.label}
                  </AdminLink>
                ) : (
                  use.label
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Choice({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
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
