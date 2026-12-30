import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Plus,
  Save,
  Star,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { MediaLibraryPicker } from "@/components/admin/MediaLibraryPicker";
import { ContentManager } from "@/components/admin/content/ContentManager";
import { UnsavedGuard } from "@/components/admin/content/UnsavedGuard";
import { useRefreshContent } from "@/components/admin/content/use-refresh-content";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { adminUploadImage } from "@/lib/admin.functions";
import {
  adventuresDefaults,
  saveAdventuresPage,
  type AdventuresPage,
} from "@/lib/adventures.functions";
import {
  adminArrangeAdventures,
  adminGetAdventures,
  type ArrangeAdventure,
} from "@/lib/content-admin.functions";
import { parseContentSearch } from "@/lib/content-items";

export const Route = createFileRoute("/_authenticated/admin/adventures/")({
  validateSearch: parseContentSearch,
  head: () => ({ meta: [{ title: "Adventures | The Baobab Collective Admin" }] }),
  component: AdminAdventures,
});

function AdminAdventures() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const setSearch = Route.useNavigate();
  const arrange = useServerFn(adminArrangeAdventures);
  const refresh = useRefreshContent();
  const change = useMutation({
    mutationFn: (edit: ArrangeAdventure) => arrange({ data: edit }),
    onSuccess: async (_result, edit) => {
      await refresh();
      toast.success(
        edit.type === "duplicate"
          ? "Copy saved as a draft"
          : edit.type === "move"
            ? "Display order updated"
            : edit.featured
              ? "Marked as featured"
              : "No longer featured",
      );
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The change could not be saved."),
  });
  const openEditor = (slug: string) =>
    void navigate({ to: "/admin/adventures/$slug", params: { slug } });

  return (
    <div className="pb-8">
      <AdminPageHeader
        icon={Compass}
        title="Adventures"
        description="The journeys shown on your website, in this order."
      >
        <Button onClick={() => openEditor("new")}>
          <Plus /> Add Adventure
        </Button>
      </AdminPageHeader>
      <ContentManager
        kind="adventures"
        singular="adventure"
        plural="adventures"
        groupLabel="Region"
        search={search}
        onSearch={(next) => void setSearch({ search: next, replace: true, resetScroll: false })}
        onEdit={(item) => openEditor(item.id)}
        onMove={(item, to) => change.mutate({ type: "move", slug: item.id, to })}
        rowActions={(item, position, total) => (
          <>
            <DropdownMenuItem
              onClick={() =>
                change.mutate({ type: "featured", slug: item.id, featured: !item.featured })
              }
            >
              <Star />
              {item.featured ? "Stop featuring" : "Feature"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => change.mutate({ type: "duplicate", slug: item.id })}>
              <Copy />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={position === 0}
              onClick={() => change.mutate({ type: "move", slug: item.id, to: position - 1 })}
            >
              <ArrowUp />
              Move up
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={position >= total - 1}
              onClick={() => change.mutate({ type: "move", slug: item.id, to: position + 1 })}
            >
              <ArrowDown />
              Move down
            </DropdownMenuItem>
          </>
        )}
      />
      <PageSettings />
    </div>
  );
}

type PageDraft = Pick<AdventuresPage, "hero" | "cta">;

/** Hero and closing section of the public Adventures page. */
function PageSettings() {
  const load = useServerFn(adminGetAdventures);
  const saveFn = useServerFn(saveAdventuresPage);
  const refresh = useRefreshContent();
  const { data, isError, refetch } = useQuery({
    queryKey: ["admin", "content", "adventures-page"],
    queryFn: async (): Promise<PageDraft> => {
      const { hero, cta } = await load();
      return {
        hero: { ...adventuresDefaults.hero, ...hero },
        cta: { ...adventuresDefaults.cta, ...cta },
      };
    },
  });
  const [draft, setDraft] = useState<PageDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [heroOpen, setHeroOpen] = useState(false);
  const [ctaOpen, setCtaOpen] = useState(false);

  useEffect(() => {
    // A background refresh never replaces unsaved typing.
    if (data) setDraft((current) => current ?? data);
  }, [data]);

  if (isError) {
    return (
      <div
        role="alert"
        className="mt-8 flex items-center justify-between gap-3 rounded-lg border p-5 text-sm"
      >
        <span>Page settings could not be loaded.</span>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  if (!draft || !data) return null;
  const hasUnsavedChanges = JSON.stringify(draft) !== JSON.stringify(data);

  async function saveAll() {
    if (!draft) return;
    setSaving(true);
    try {
      await saveFn({ data: draft });
      await refresh();
      toast.success("Page settings saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Page settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <UnsavedGuard isDirty={() => hasUnsavedChanges} />
      {/* ── 10. PAGE SETTINGS (Collapsible below adventure management) ───────── */}
      <section className="mt-12 rounded-lg border border-border bg-background overflow-hidden">
        <header className="px-6 py-5 border-b border-border bg-muted/50 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs capitalize font-semibold text-primary">Configuration</span>
            </div>
            <h2 className="font-semibold text-lg text-foreground leading-tight mt-0.5">
              Page Settings
            </h2>
            <p className="text-xs text-foreground/60 mt-0.5">
              Customize the hero media, header text, and closing call-to-action for the public
              /adventures page.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const anyClosed = !heroOpen || !ctaOpen;
                setHeroOpen(anyClosed);
                setCtaOpen(anyClosed);
              }}
              className="text-xs"
            >
              {!heroOpen || !ctaOpen ? "Expand All" : "Collapse All"}
            </Button>
            {hasUnsavedChanges && (
              <Button
                size="sm"
                onClick={saveAll}
                disabled={saving}
                className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm text-xs"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 mr-1" />
                )}
                Save Page Settings
              </Button>
            )}
          </div>
        </header>

        <div className="divide-y divide-border">
          {/* Hero Settings Accordion */}
          <div className="bg-background">
            <button
              type="button"
              onClick={() => setHeroOpen((o) => !o)}
              className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-foreground leading-none">
                    Hero Section & Copy
                  </h3>
                  <p className="text-xs text-foreground/55 mt-1">
                    Background banner, focal point, and main headline shown at the top of
                    /adventures.
                  </p>
                </div>
              </div>
              <span className="text-foreground/50">
                {heroOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {heroOpen && (
              <div className="p-6 border-t border-border/50 bg-muted/10 space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                      Hero background image
                    </Label>
                    <ManagedImageUpload
                      value={draft.hero.image}
                      onChange={(url) =>
                        setDraft({ ...draft, hero: { ...draft.hero, image: url } })
                      }
                      recommendedRatio="16:9 or wider"
                      altText={draft.hero.imageAlt}
                      focalX={draft.hero.focalX ?? 50}
                      focalY={draft.hero.focalY ?? 50}
                      onFocalChange={(focalX, focalY) =>
                        setDraft({ ...draft, hero: { ...draft.hero, focalX, focalY } })
                      }
                    />
                  </div>

                  <div className="space-y-4">
                    <div>
                      <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                        Hero image alt text
                      </Label>
                      <Input
                        value={draft.hero.imageAlt ?? ""}
                        placeholder="Describe the hero image for screen readers…"
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, imageAlt: e.target.value } })
                        }
                      />
                    </div>

                    <div>
                      <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                        Eyebrow
                      </Label>
                      <Input
                        value={draft.hero.eyebrow}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, eyebrow: e.target.value } })
                        }
                        placeholder="e.g. Adventures"
                      />
                    </div>

                    <div>
                      <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                        Headline
                      </Label>
                      <Textarea
                        rows={2}
                        value={draft.hero.headline}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, headline: e.target.value } })
                        }
                        placeholder="e.g. EXPERIENCE KENYA BEYOND THE ORDINARY."
                      />
                    </div>

                    <div>
                      <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                        Subhead
                      </Label>
                      <Textarea
                        rows={3}
                        value={draft.hero.subhead}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, subhead: e.target.value } })
                        }
                        placeholder="Journeys designed around your pace, your curiosity…"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Closing CTA Settings Accordion */}
          <div className="bg-background">
            <button
              type="button"
              onClick={() => setCtaOpen((o) => !o)}
              className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg text-foreground leading-none">
                    Closing Call-To-Action (CTA)
                  </h3>
                  <p className="text-xs text-foreground/55 mt-1">
                    The final invitation and contact button at the bottom of the /adventures page.
                  </p>
                </div>
              </div>
              <span className="text-foreground/50">
                {ctaOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {ctaOpen && (
              <div className="p-6 border-t border-border/50 bg-muted/10">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                      Eyebrow
                    </Label>
                    <Input
                      value={draft.cta.eyebrow}
                      onChange={(e) =>
                        setDraft({ ...draft, cta: { ...draft.cta, eyebrow: e.target.value } })
                      }
                    />
                  </div>

                  <div>
                    <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                      Button label
                    </Label>
                    <Input
                      value={draft.cta.buttonLabel}
                      onChange={(e) =>
                        setDraft({ ...draft, cta: { ...draft.cta, buttonLabel: e.target.value } })
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                      Headline
                    </Label>
                    <Input
                      value={draft.cta.headline}
                      onChange={(e) =>
                        setDraft({ ...draft, cta: { ...draft.cta, headline: e.target.value } })
                      }
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <Label className="mb-1.5 block text-xs capitalize text-foreground/60">
                      Body Copy
                    </Label>
                    <Textarea
                      rows={3}
                      value={draft.cta.body}
                      onChange={(e) =>
                        setDraft({ ...draft, cta: { ...draft.cta, body: e.target.value } })
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── 11. STICKY SAVE FOOTER ────────────────────────────────────────────── */}
      {hasUnsavedChanges && (
        <div className="sticky bottom-0 -mx-4 md:-mx-8 lg:-mx-10 px-4 md:px-8 lg:px-10 py-3.5 bg-background/95 backdrop-blur border-t border-border flex items-center justify-between shadow-lg z-30">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-warning animate-pulse" />
            <span className="text-xs font-semibold text-foreground">You have unsaved changes</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (data) setDraft(data);
              }}
              disabled={saving}
              className="text-xs"
            >
              Discard changes
            </Button>
            <Button
              size="sm"
              onClick={saveAll}
              disabled={saving}
              className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm text-xs"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 mr-1" />
              )}
              Save changes
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function humanSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

// ─── ManagedImageUpload ────────────────────────────────────────────────────────

function ManagedImageUpload({
  value,
  onChange,
  recommendedRatio,
  altText,
  focalX = 50,
  focalY = 50,
  onFocalChange,
}: {
  value: string;
  onChange: (url: string) => void;
  recommendedRatio: string;
  altText?: string;
  focalX?: number;
  focalY?: number;
  onFocalChange?: (x: number, y: number) => void;
}) {
  const upload = useServerFn(adminUploadImage);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [fileMeta, setFileMeta] = useState<{ name: string; size: number } | null>(null);
  const altComplete = Boolean(altText?.trim());

  async function pick(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif|avif)/i.test(file.type)) {
      toast.error("Choose a PNG, JPG, WEBP, GIF, or AVIF image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be smaller than 8MB");
      return;
    }
    setBusy(true);
    setFileMeta({ name: file.name, size: file.size });
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]);
      const res = await upload({
        data: {
          filename: file.name,
          contentType: file.type || "image/jpeg",
          base64: btoa(binary),
        },
      });
      onChange(res.url);
      toast.success("Image uploaded");
    } catch (e: any) {
      toast.error(e?.message ?? "Upload failed");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />

      {/* Requirements bar */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-foreground/55">Recommended: {recommendedRatio}</p>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
            altComplete ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
          }`}
        >
          {altComplete ? "Alt text ✓" : "Alt text needed"}
        </span>
      </div>

      {value ? (
        <div className="border border-border bg-background rounded-lg overflow-hidden">
          <div className="bg-muted">
            <img src={value} alt="" className="mx-auto max-h-48 w-full object-contain" />
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/30 p-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              {busy ? (
                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 mr-1" />
              )}
              Replace
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setLibraryOpen(true)}
              disabled={busy}
            >
              <FolderOpen className="w-3.5 h-3.5 mr-1" /> Library
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setFileMeta(null);
                onChange("");
              }}
              className="text-destructive border-destructive/30 hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="w-3.5 h-3.5 mr-1" /> Remove
            </Button>
            <span className="ml-auto max-w-[55%] truncate text-xs text-foreground/50" title={value}>
              {fileMeta ? `${fileMeta.name} – ${humanSize(fileMeta.size)}` : value.split("/").pop()}
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          disabled={busy}
          className={`flex w-full flex-col items-center justify-center gap-3 border-2 border-dashed rounded-lg px-6 py-8 text-center transition-colors ${
            drag
              ? "border-primary bg-primary/5"
              : "border-border bg-muted/30 hover:border-primary hover:bg-primary/5"
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-foreground/70">
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
          </div>
          <div>
            <p className="text-sm font-medium">Drop an image here or click to upload</p>
            <p className="mt-1 text-xs text-foreground/50">PNG, JPG, WEBP, GIF, AVIF – up to 8MB</p>
          </div>
        </button>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setLibraryOpen(true)}
        className="w-full"
      >
        <FolderOpen className="w-3.5 h-3.5 mr-1" /> Choose from media library
      </Button>

      <Input
        value={value ?? ""}
        onChange={(e) => {
          setFileMeta(null);
          onChange(e.target.value);
        }}
        placeholder="…or paste an image URL"
        className="text-xs"
      />

      {value && (
        <div className="space-y-2 pt-1">
          <p className="text-xs font-medium text-foreground/60 capitalize">Focal point</p>
          <FocalSlider
            label="Horizontal"
            value={focalX}
            onChange={(next) => onFocalChange?.(next, focalY)}
          />
          <FocalSlider
            label="Vertical"
            value={focalY}
            onChange={(next) => onFocalChange?.(focalX, next)}
          />
        </div>
      )}

      <MediaLibraryPicker
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        onSelect={(urls) => {
          const [url] = urls;
          if (!url) return;
          setFileMeta(null);
          onChange(url);
        }}
      />
    </div>
  );
}

// ─── FocalSlider ──────────────────────────────────────────────────────────────

function FocalSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-xs text-foreground/75">{label}</p>
        <span className="text-xs tabular-nums text-foreground/50">{Math.round(value)}%</span>
      </div>
      <Slider
        value={[value]}
        min={0}
        max={100}
        step={1}
        onValueChange={([next]) => onChange(next ?? value)}
      />
    </div>
  );
}
