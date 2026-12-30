import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, FileText, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { ContentManager } from "@/components/admin/content/ContentManager";
import { DiscardDialog } from "@/components/admin/content/UnsavedGuard";
import { useRefreshContent } from "@/components/admin/content/use-refresh-content";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adminGet } from "@/lib/admin.functions";
import { articleStatus, parseContentSearch, type ContentItem } from "@/lib/content-items";
import { adminUploadJournalImage, adminUpsertArticle } from "@/lib/journal-admin.functions";

export const Route = createFileRoute("/_authenticated/admin/journal")({
  validateSearch: parseContentSearch,
  head: () => ({ meta: [{ title: "Journal | The Baobab Collective Admin" }] }),
  component: JournalAdmin,
});

type Article = {
  id?: string;
  slug: string;
  title: string;
  excerpt?: string | null;
  image?: string | null;
  date?: string | null;
  read_time?: string | null;
  category?: string | null;
  author?: string | null;
  content: string[];
  sort_order?: number | null;
  published: boolean;
  scheduled_at?: string | null;
  published_at?: string | null;
};

const EMPTY: Article = {
  slug: "",
  title: "",
  excerpt: "",
  image: "",
  date: "",
  read_time: "",
  category: "",
  author: "",
  content: [],
  sort_order: 0,
  published: false,
  scheduled_at: null,
  published_at: null,
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function JournalAdmin() {
  const search = Route.useSearch();
  const setSearch = Route.useNavigate();
  const get = useServerFn(adminGet);
  const upsert = useServerFn(adminUpsertArticle);
  const upload = useServerFn(adminUploadJournalImage);
  const refresh = useRefreshContent();

  const [editing, setEditing] = useState<Article | null>(null);
  const [original, setOriginal] = useState("");
  const [discarding, setDiscarding] = useState(false);

  const open = (article: Article) => {
    setEditing(article);
    setOriginal(JSON.stringify(article));
  };
  const close = () => {
    setEditing(null);
    setDiscarding(false);
  };
  const requestClose = () => {
    if (JSON.stringify(editing) === original) close();
    else setDiscarding(true);
  };

  const mUpsert = useMutation({
    mutationFn: (row: Article) => upsert({ data: row }),
    onSuccess: async () => {
      close();
      await refresh();
      toast.success("Article saved");
    },
    onError: (e: any) =>
      toast.error(
        /duplicate key/i.test(e?.message ?? "")
          ? "Another article already uses this web address. Please choose a different one."
          : "The article could not be saved. Please try again.",
      ),
  });
  const mOpen = useMutation({
    mutationFn: async (item: ContentItem) =>
      (await get({ data: { table: "journal_articles", id: item.id } })) as Article | null,
    onSuccess: (row: Article | null) => {
      if (!row) {
        toast.error("This article no longer exists.");
        return;
      }
      // An article whose scheduled time has passed is already live, so the editor shows it that way.
      const live = articleStatus(row) === "published";
      open({
        ...row,
        content: row.content ?? [],
        published: live,
        published_at: row.published_at ?? (live ? (row.scheduled_at ?? null) : null),
        scheduled_at: live ? null : (row.scheduled_at ?? null),
      });
    },
    onError: () => toast.error("This article could not be opened. Please try again."),
  });

  const onChange = <K extends keyof Article>(k: K, v: Article[K]) =>
    setEditing((prev) => (prev ? { ...prev, [k]: v } : prev));
  const setPublished = (published: boolean) =>
    setEditing((prev) =>
      prev ? { ...prev, published, scheduled_at: published ? null : prev.scheduled_at } : prev,
    );

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.title.trim()) {
      toast.error("Title is required");
      return;
    }
    mUpsert.mutate({
      ...editing,
      slug: editing.slug.trim() || slugify(editing.title),
      content: editing.content.map((line) => line.trim()).filter(Boolean),
      scheduled_at: editing.scheduled_at ? new Date(editing.scheduled_at).toISOString() : null,
    });
  };

  return (
    <div>
      <AdminPageHeader
        icon={FileText}
        title="Journal"
        description="Write, schedule and publish stories from the field."
      >
        <Button onClick={() => open({ ...EMPTY })}>
          <Plus /> New Article
        </Button>
      </AdminPageHeader>

      <ContentManager
        kind="journal_articles"
        singular="article"
        plural="articles"
        groupLabel="Category"
        defaultSort="updated"
        search={search}
        onSearch={(next) => void setSearch({ search: next, replace: true, resetScroll: false })}
        onEdit={(item) => mOpen.mutate(item)}
        deleteNote={() =>
          "When no articles are published, the Journal page shows its built-in sample stories."
        }
      />

      <Dialog open={editing !== null} onOpenChange={(next) => !next && requestClose()}>
        <DialogContent className="max-w-5xl gap-0 overflow-hidden p-0 sm:w-[calc(100%-3rem)]">
          <DialogHeader className="shrink-0 border-b border-border bg-muted/60 px-5 py-4 pr-12 sm:px-7 sm:py-5">
            <DialogTitle>{editing?.id ? "Edit article" : "New article"}</DialogTitle>
            <DialogDescription>
              Save as a draft to preview it, schedule it for later, or publish it now.
            </DialogDescription>
          </DialogHeader>

          {editing && (
            <form onSubmit={save} className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-muted/20 p-4 sm:p-6">
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,85fr)_minmax(0,15fr)]">
                  <div className="space-y-4 min-w-0">
                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="md:col-span-2">
                        <Label>Title</Label>
                        <Input
                          value={editing.title}
                          onChange={(e) => {
                            const t = e.target.value;
                            setEditing((p) =>
                              p ? { ...p, title: t, slug: p.slug || slugify(t) } : p,
                            );
                          }}
                          required
                        />
                      </div>
                      <div>
                        <Label>Slug</Label>
                        <Input
                          value={editing.slug}
                          onChange={(e) => onChange("slug", slugify(e.target.value))}
                          placeholder="auto-generated-from-title"
                        />
                      </div>
                      <div>
                        <Label>Category</Label>
                        <Input
                          value={editing.category ?? ""}
                          onChange={(e) => onChange("category", e.target.value)}
                          placeholder="Conservation, Field Notes…"
                        />
                      </div>
                      <div>
                        <Label>Author</Label>
                        <Input
                          value={editing.author ?? ""}
                          onChange={(e) => onChange("author", e.target.value)}
                          placeholder="By line"
                        />
                      </div>
                      <div>
                        <Label>Read time</Label>
                        <Input
                          value={editing.read_time ?? ""}
                          onChange={(e) => onChange("read_time", e.target.value)}
                          placeholder="5 min read"
                        />
                      </div>
                      <div>
                        <Label>Display date</Label>
                        <Input
                          value={editing.date ?? ""}
                          onChange={(e) => onChange("date", e.target.value)}
                          placeholder="June 2026"
                        />
                      </div>
                      <div>
                        <Label>Sort order</Label>
                        <Input
                          type="number"
                          value={editing.sort_order ?? 0}
                          onChange={(e) => onChange("sort_order", Number(e.target.value))}
                        />
                      </div>
                    </div>

                    <div>
                      <Label>Excerpt</Label>
                      <Textarea
                        rows={2}
                        value={editing.excerpt ?? ""}
                        onChange={(e) => onChange("excerpt", e.target.value)}
                        placeholder="One-line summary shown on the journal index"
                      />
                    </div>

                    <div>
                      <Label>Content (one paragraph per line)</Label>
                      <Textarea
                        rows={10}
                        value={
                          Array.isArray(editing.content)
                            ? editing.content.join("\n")
                            : (editing.content ?? "")
                        }
                        onChange={(e) =>
                          onChange("content", e.target.value.split("\n").map((s) => s) as any)
                        }
                      />
                      <p className="text-xs text-foreground/50 mt-1">
                        Each line becomes its own paragraph.
                      </p>
                    </div>

                    <div className="border border-border rounded-lg p-4 bg-muted/40 space-y-4">
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <div>
                          <p className="font-medium text-foreground inline-flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-primary" /> Publishing
                          </p>
                          <p className="text-xs text-foreground/60">
                            Toggle live, or set a future time to auto-publish.
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <Checkbox
                            checked={!!editing.published}
                            onCheckedChange={(v) => setPublished(v === true)}
                          />
                          <span className="text-sm">Published</span>
                        </label>
                      </div>
                      <div>
                        <Label className="inline-flex items-center gap-2">
                          <CalendarClock className="w-4 h-4 text-primary" /> Schedule (optional)
                        </Label>
                        <Input
                          type="datetime-local"
                          value={toLocalInput(editing.scheduled_at)}
                          onChange={(e) =>
                            onChange(
                              "scheduled_at",
                              e.target.value ? new Date(e.target.value).toISOString() : null,
                            )
                          }
                        />
                        <p className="text-xs text-foreground/50 mt-1">
                          The article appears on your website by itself at this time.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div>
                      <Label>Hero image</Label>
                      <ImageUploader
                        value={editing.image ?? ""}
                        onChange={(v: string) => onChange("image", v)}
                        uploadFn={upload as any}
                        maxSizeMB={5}
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-border bg-background px-4 py-3 sm:px-6 sm:py-4">
                <Button type="button" variant="ghost" onClick={requestClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={mUpsert.isPending}>
                  {mUpsert.isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                  Save article
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <DiscardDialog open={discarding} onKeep={() => setDiscarding(false)} onDiscard={close} />
    </div>
  );
}
