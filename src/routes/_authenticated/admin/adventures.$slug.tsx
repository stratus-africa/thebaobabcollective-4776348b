import { useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Eye, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { MultiImageUploader } from "@/components/admin/MultiImageUploader";
import { Completeness, ContentStatusBadge } from "@/components/admin/content/ContentManager";
import { LinesField } from "@/components/admin/content/LinesField";
import { SeoFields } from "@/components/admin/content/SeoFields";
import { UnsavedGuard } from "@/components/admin/content/UnsavedGuard";
import { openPreview } from "@/components/admin/content/open-preview";
import { useRefreshContent } from "@/components/admin/content/use-refresh-content";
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
import { Textarea } from "@/components/ui/textarea";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { blankAdventure, type AdventuresSignature } from "@/lib/adventures.functions";
import {
  adminGetAdventures,
  adminListContent,
  adminSaveAdventure,
} from "@/lib/content-admin.functions";
import { calculateCompleteness, missingLabels } from "@/lib/content-completeness";

export const Route = createFileRoute("/_authenticated/admin/adventures/$slug")({
  loader: async ({ params }) => {
    if (params.slug === "new") return { adventure: blankAdventure(), isNew: true };
    const { signatures } = await adminGetAdventures();
    const adventure = signatures.find((s) => s.slug === params.slug);
    if (!adventure) throw notFound();
    return { adventure, isNew: false };
  },
  // Always edit the latest saved version.
  staleTime: 0,
  gcTime: 0,
  notFoundComponent: () => (
    <div className="space-y-3 py-16 text-center">
      <p>This adventure could not be found.</p>
      <Button asChild variant="outline">
        <Link to="/admin/adventures">Back to Adventures</Link>
      </Button>
    </div>
  ),
  errorComponent: () => (
    <p role="alert" className="py-16 text-center">
      This adventure could not be loaded. Please refresh the page.
    </p>
  ),
  component: AdventureEditorPage,
});

function AdventureEditorPage() {
  const { adventure, isNew } = Route.useLoaderData();
  return <AdventureEditor key={isNew ? "new" : adventure.slug} saved={adventure} isNew={isNew} />;
}

const DIFFICULTIES = ["Easy", "Moderate", "Active", "Challenging"];

function AdventureEditor({ saved, isNew }: { saved: AdventuresSignature; isNew: boolean }) {
  const navigate = useNavigate();
  const save = useServerFn(adminSaveAdventure);
  const list = useServerFn(adminListContent);
  const refresh = useRefreshContent();
  const { currencySymbol } = useSiteSettings();
  const [draft, setDraft] = useState<AdventuresSignature>(saved);
  const savedOnce = useRef(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const { data: places } = useQuery({
    queryKey: ["admin", "content", "destinations"],
    queryFn: () => list({ data: { kind: "destinations" } }),
  });
  const chosen = draft.destinations ?? [];
  // Names saved earlier stay visible even if the destination was renamed or deleted.
  const placeNames = [...new Set([...(places ?? []).map((p) => p.title), ...chosen])].sort();

  const set = <K extends keyof AdventuresSignature>(field: K, value: AdventuresSignature[K]) =>
    setDraft((prev) => ({ ...prev, [field]: value }));

  const mutation = useMutation({
    mutationFn: () => save({ data: { originalSlug: isNew ? null : saved.slug, adventure: draft } }),
    onSuccess: async () => {
      savedOnce.current = true;
      await refresh();
      toast.success(isNew ? "Adventure created" : "Adventure saved");
      void navigate({ to: "/admin/adventures" });
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "The adventure could not be saved."),
  });

  const completeness = calculateCompleteness(draft);
  const status = draft.status ?? "draft";
  const steps = draft.itinerary ?? [];
  const setStep = (index: number, patch: Partial<(typeof steps)[number]>) =>
    set(
      "itinerary",
      steps.map((step, i) => (i === index ? { ...step, ...patch } : step)),
    );

  return (
    <form
      className="space-y-6 pb-8"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <UnsavedGuard isDirty={() => dirty && !savedOnce.current} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Link
            to="/admin/adventures"
            className="mb-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-3.5" /> Back to Adventures
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold">{isNew ? "New Adventure" : "Edit Adventure"}</h1>
            <ContentStatusBadge status={saved.status ?? "draft"} />
          </div>
          <Completeness percent={completeness.percent} missing={missingLabels(completeness)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <Button
              type="button"
              variant="outline"
              disabled={dirty}
              title={dirty ? "Save your changes to preview them" : undefined}
              onClick={() =>
                void openPreview(
                  "adventures",
                  `/adventures/${saved.slug}`,
                  saved.status ?? "published",
                )
              }
            >
              <Eye />
              Preview
            </Button>
          )}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="animate-spin" /> : <Save />}
            {mutation.isPending ? "Saving…" : "Save Adventure"}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Panel title="Details">
            <Field id="adventure-name" label="Adventure name">
              <Input
                id="adventure-name"
                required
                value={draft.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="adventure-region" label="Region">
                <Input
                  id="adventure-region"
                  value={draft.region}
                  onChange={(e) => set("region", e.target.value)}
                />
              </Field>
              <Field id="adventure-terrain" label="Terrain">
                <Input
                  id="adventure-terrain"
                  value={draft.terrain}
                  onChange={(e) => set("terrain", e.target.value)}
                />
              </Field>
              <Field id="adventure-nights" label="Nights">
                <Input
                  id="adventure-nights"
                  value={draft.nights}
                  placeholder="7 nights"
                  onChange={(e) => set("nights", e.target.value)}
                />
              </Field>
              <Field id="adventure-difficulty" label="Difficulty">
                <Select value={draft.difficulty} onValueChange={(v) => set("difficulty", v)}>
                  <SelectTrigger id="adventure-difficulty">
                    <SelectValue placeholder="Choose" />
                  </SelectTrigger>
                  <SelectContent>
                    {[...new Set([...DIFFICULTIES, draft.difficulty].filter(Boolean))].map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field id="adventure-short" label="Short description">
              <Textarea
                id="adventure-short"
                rows={3}
                value={draft.shortDescription ?? ""}
                placeholder="Shown on cards and lists"
                onChange={(e) => set("shortDescription", e.target.value)}
              />
            </Field>
            <Field id="adventure-description" label="Full description">
              <Textarea
                id="adventure-description"
                rows={8}
                value={draft.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </Field>
            <LinesField
              id="adventure-highlights"
              label="Highlights"
              value={draft.highlights}
              onChange={(v) => set("highlights", v)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <LinesField
                id="adventure-included"
                label="Included"
                value={draft.included}
                onChange={(v) => set("included", v)}
              />
              <LinesField
                id="adventure-not-included"
                label="Not included"
                value={draft.notIncluded}
                onChange={(v) => set("notIncluded", v)}
              />
            </div>
          </Panel>

          <Panel title="Daily itinerary">
            {steps.map((step, index) => (
              <fieldset key={index} className="space-y-3 rounded-md border p-4">
                <legend className="px-1 text-xs text-muted-foreground">Step {index + 1}</legend>
                <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)_auto] sm:items-end">
                  <Field id={`step-day-${index}`} label="Day">
                    <Input
                      id={`step-day-${index}`}
                      value={step.day}
                      placeholder={`Day ${index + 1}`}
                      onChange={(e) => setStep(index, { day: e.target.value })}
                    />
                  </Field>
                  <Field id={`step-title-${index}`} label="Title">
                    <Input
                      id={`step-title-${index}`}
                      value={step.title}
                      onChange={(e) => setStep(index, { title: e.target.value })}
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove step ${index + 1}`}
                    onClick={() =>
                      set(
                        "itinerary",
                        steps.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
                <Field id={`step-text-${index}`} label="What happens">
                  <Textarea
                    id={`step-text-${index}`}
                    rows={2}
                    value={step.description}
                    onChange={(e) => setStep(index, { description: e.target.value })}
                  />
                </Field>
              </fieldset>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                set("itinerary", [
                  ...steps,
                  { day: `Day ${steps.length + 1}`, title: "", description: "" },
                ])
              }
            >
              <Plus />
              Add a day
            </Button>
          </Panel>

          <Panel title="Gallery">
            <MultiImageUploader
              value={draft.gallery ?? []}
              onChange={(urls) => set("gallery", urls)}
            />
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Publishing">
            <Field id="adventure-status" label="Status">
              <Select
                value={status}
                onValueChange={(v) => set("status", v as AdventuresSignature["status"])}
              >
                <SelectTrigger id="adventure-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={Boolean(draft.featured)}
                onCheckedChange={(v) => set("featured", v === true)}
              />
              Featured adventure
            </label>
            <Field id="adventure-slug" label="Web address">
              <Input
                id="adventure-slug"
                value={draft.slug}
                placeholder="Created from the name"
                onChange={(e) => set("slug", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                /adventures/{draft.slug || "…"}
                {!isNew &&
                  draft.slug !== saved.slug &&
                  ". Links to the old address will stop working."}
              </p>
            </Field>
            <Field id="adventure-price" label={`Price from (${currencySymbol})`}>
              <Input
                id="adventure-price"
                type="number"
                min={0}
                step={1}
                value={draft.priceFrom ?? ""}
                placeholder="Price on request"
                onChange={(e) =>
                  set(
                    "priceFrom",
                    e.target.value ? Math.max(0, Math.round(Number(e.target.value))) : null,
                  )
                }
              />
            </Field>
          </Panel>

          <Panel title="Main photo">
            <ImageUploader
              label="Main photo"
              value={draft.image}
              onChange={(url) => set("image", url)}
            />
            <Field id="adventure-alt" label="Photo description">
              <Input
                id="adventure-alt"
                value={draft.imageAlt ?? ""}
                placeholder="Describes the photo for screen readers"
                onChange={(e) => set("imageAlt", e.target.value)}
              />
            </Field>
          </Panel>

          <Panel title="Destinations and categories">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Destinations visited</legend>
              <div className="grid max-h-56 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
                {placeNames.map((name) => (
                  <label key={name} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={chosen.includes(name)}
                      onCheckedChange={(on) =>
                        set(
                          "destinations",
                          on === true ? [...chosen, name] : chosen.filter((n) => n !== name),
                        )
                      }
                    />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
            <LinesField
              id="adventure-types"
              label="Adventure categories"
              rows={3}
              placeholder={"Wildlife\nWalking safari"}
              value={draft.experienceTypes ?? []}
              onChange={(v) => set("experienceTypes", v)}
            />
            <LinesField
              id="adventure-styles"
              label="Travel styles"
              rows={2}
              placeholder={"Couples\nFamilies"}
              value={draft.travelStyles ?? []}
              onChange={(v) => set("travelStyles", v)}
            />
          </Panel>

          <Panel title="Search engines">
            <SeoFields
              title={draft.seoTitle ?? ""}
              description={draft.seoDescription ?? ""}
              onTitle={(v) => set("seoTitle", v)}
              onDescription={(v) => set("seoDescription", v)}
            />
          </Panel>
        </div>
      </div>
    </form>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-4 rounded-lg border bg-background p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
