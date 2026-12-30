import { useMemo, useState } from "react";
import { createFileRoute, notFound, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Building,
  HelpCircle,
  LayoutList,
  MapPin,
  Plus,
  Star,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { MultiImageUploader } from "@/components/admin/MultiImageUploader";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { ContentManager } from "@/components/admin/content/ContentManager";
import { DiscardDialog } from "@/components/admin/content/UnsavedGuard";
import { useRefreshContent } from "@/components/admin/content/use-refresh-content";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { adminGet, adminUpsert } from "@/lib/admin.functions";
import { adminListContent } from "@/lib/content-admin.functions";
import { parseContentSearch, type ContentItem, type TableKind } from "@/lib/content-items";
import { hasBuiltInDestination } from "@/lib/destinations.data";

type FormKind = Exclude<TableKind, "destinations" | "journal_articles">;

type Section = {
  label: string;
  description: string;
  singular: string;
  plural: string;
  groupLabel?: string;
  icon: LucideIcon;
};
const SECTIONS: Record<FormKind | "destinations", Section> = {
  destinations: {
    label: "Destinations",
    description: "The places shown on your website and map.",
    singular: "destination",
    plural: "destinations",
    groupLabel: "Region",
    icon: MapPin,
  },
  lodges: {
    label: "Lodges",
    description: "Your partner lodges and where they are.",
    singular: "lodge",
    plural: "lodges",
    groupLabel: "Location",
    icon: Building,
  },
  testimonials: {
    label: "Testimonials",
    description: "What your guests say about their journeys.",
    singular: "testimonial",
    plural: "testimonials",
    groupLabel: "Rating",
    icon: Star,
  },
  faqs: {
    label: "FAQs",
    description: "Questions and answers for travellers.",
    singular: "FAQ",
    plural: "FAQs",
    groupLabel: "Category",
    icon: HelpCircle,
  },
  itineraries: {
    label: "Journeys",
    description: "Individual journey pages.",
    singular: "journey",
    plural: "journeys",
    groupLabel: "Length",
    icon: LayoutList,
  },
  journey_categories: {
    label: "Journey Categories",
    description: "Groups of journeys.",
    singular: "category",
    plural: "categories",
    icon: LayoutList,
  },
};

type FieldType =
  | "text"
  | "textarea"
  | "rich"
  | "number"
  | "bool"
  | "array"
  | "image"
  | "images"
  | "select"
  | "destination";
type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  icon?: "pin" | "hash";
  options?: string[];
};
const REQUIRED = ["name", "title", "question"];

const FORM_LAYOUT: Record<string, { rows: FieldDef[][] }> = {
  lodges: {
    rows: [
      [
        {
          name: "name",
          label: "Name",
          type: "text",
          placeholder: "e.g. Singita Sabi Sand",
          icon: "pin",
        },
      ],
      [
        {
          name: "location",
          label: "Location",
          type: "text",
          placeholder: "e.g. Maasai Mara, Kenya",
        },
        { name: "destination_id", label: "Destination", type: "destination" },
      ],
      [{ name: "slug", label: "Web address", type: "text", placeholder: "Created from the name" }],
      [
        {
          name: "description",
          label: "Description",
          type: "rich",
          placeholder: "Describe this lodge…",
        },
      ],
      [{ name: "hero_image", label: "Hero Image", type: "image" }],
      [{ name: "gallery", label: "Gallery", type: "images" }],
      [{ name: "amenities", label: "Amenities (one per line)", type: "array" }],
      [
        { name: "price_from_usd", label: "Price from (USD)", type: "number" },
        { name: "sort_order", label: "Display order (lowest first)", type: "number", icon: "hash" },
      ],
      [{ name: "seo_title", label: "Search title (blank uses the name)", type: "text" }],
      [
        {
          name: "seo_description",
          label: "Search description (blank uses the description)",
          type: "textarea",
        },
      ],
      [{ name: "published", label: "Published", type: "bool" }],
    ],
  },
  itineraries: {
    rows: [
      [
        {
          name: "name",
          label: "Name",
          type: "text",
          placeholder: "e.g. Okavango Reverie",
          icon: "pin",
        },
      ],
      [
        { name: "nights", label: "Nights", type: "text", placeholder: "e.g. 8 nights" },
        { name: "slug", label: "Slug", type: "text", placeholder: "auto-from-name" },
      ],
      [
        {
          name: "category_id",
          label: "Category ID",
          type: "text",
          placeholder: "uuid of journey_categories row",
        },
      ],
      [
        {
          name: "description",
          label: "Description",
          type: "rich",
          placeholder: "Describe this journey…",
        },
      ],
      [{ name: "highlights", label: "Highlights (one per line)", type: "array" }],
      [{ name: "image", label: "Hero Image", type: "image" }],
      [{ name: "price_from_usd", label: "Price from (USD)", type: "number" }],
      [
        { name: "sort_order", label: "Display order (lowest first)", type: "number", icon: "hash" },
        { name: "published", label: "Published", type: "bool" },
      ],
    ],
  },
  journey_categories: {
    rows: [
      [{ name: "title", label: "Title", type: "text" }],
      [
        { name: "slug", label: "Slug", type: "text" },
        { name: "tagline", label: "Tagline", type: "text" },
      ],
      [{ name: "intro", label: "Intro", type: "rich" }],
      [{ name: "hero_image", label: "Hero Image", type: "image" }],
      [
        { name: "sort_order", label: "Display order (lowest first)", type: "number", icon: "hash" },
        { name: "published", label: "Published", type: "bool" },
      ],
    ],
  },
  testimonials: {
    rows: [
      [{ name: "name", label: "Name", type: "text" }],
      [
        { name: "location", label: "Location", type: "text" },
        { name: "trip_taken", label: "Trip", type: "text" },
      ],
      [{ name: "quote", label: "Quote", type: "rich" }],
      [
        {
          name: "rating",
          label: "Rating (stars)",
          type: "select",
          options: ["5", "4", "3", "2", "1"],
        },
        { name: "sort_order", label: "Display order (lowest first)", type: "number", icon: "hash" },
      ],
      [{ name: "published", label: "Published", type: "bool" }],
    ],
  },
  faqs: {
    rows: [
      [{ name: "question", label: "Question", type: "text" }],
      [
        {
          name: "category",
          label: "Category",
          type: "select",
          options: ["planning", "conservation", "logistics"],
        },
      ],
      [{ name: "answer", label: "Answer", type: "rich" }],
      [
        { name: "sort_order", label: "Display order (lowest first)", type: "number", icon: "hash" },
        { name: "published", label: "Published", type: "bool" },
      ],
    ],
  },
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const Route = createFileRoute("/_authenticated/admin/content/$table")({
  validateSearch: parseContentSearch,
  beforeLoad: ({ params }) => {
    if (params.table === "adventures") throw redirect({ to: "/admin/adventures" });
    if (params.table === "journal_articles") throw redirect({ to: "/admin/journal" });
    if (!(params.table in SECTIONS)) throw notFound();
  },
  notFoundComponent: () => <p className="py-16 text-center">This section does not exist.</p>,
  component: ContentPage,
});

function ContentPage() {
  const { table } = Route.useParams();
  return <ContentAdmin key={table} table={table as keyof typeof SECTIONS} />;
}

function ContentAdmin({ table }: { table: keyof typeof SECTIONS }) {
  const search = Route.useSearch();
  const setSearch = Route.useNavigate();
  const navigate = useNavigate();
  const upsert = useServerFn(adminUpsert);
  const get = useServerFn(adminGet);
  const refresh = useRefreshContent();
  const section = SECTIONS[table];

  const [editing, setEditing] = useState<any | null>(null);
  const [original, setOriginal] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const layout = FORM_LAYOUT[table];
  const flatFields = useMemo(() => (layout?.rows ?? []).flat(), [layout]);

  const open = (row: any) => {
    setEditing(row);
    setOriginal(JSON.stringify(row));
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
    mutationFn: (row: any) => upsert({ data: { table, row } }),
    onSuccess: async (_d, vars: any) => {
      // Clear any rich-text drafts for this record
      try {
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith(`cms:rt:${table}:${vars.id || "new"}:`)) localStorage.removeItem(k);
        });
      } catch {
        /* Storage may be unavailable. */
      }
      close();
      await refresh();
      toast.success("Saved");
    },
    onError: (e: any) =>
      toast.error(
        /duplicate key/i.test(e?.message ?? "")
          ? "Another item already uses this web address. Please choose a different one."
          : "It could not be saved. Please check the fields and try again.",
      ),
  });
  const mOpen = useMutation({
    mutationFn: (item: ContentItem) => get({ data: { table, id: item.id } }),
    onSuccess: (row) => (row ? open(row) : toast.error("This item no longer exists.")),
    onError: () => toast.error("This item could not be opened. Please try again."),
  });

  const startCreate = () => {
    if (table === "destinations") {
      void navigate({ to: "/admin/destinations/$id", params: { id: "new" } });
      return;
    }
    const blank: any = { id: "" };
    flatFields.forEach((f) => {
      if (f.type === "destination") blank[f.name] = null;
      else if (f.type === "bool") blank[f.name] = false;
      else if (f.type === "select") blank[f.name] = f.options?.[0] ?? "";
      else if (f.type === "array" || f.type === "images") blank[f.name] = [];
      else if (f.type === "number") blank[f.name] = f.name === "sort_order" ? 0 : null;
      else blank[f.name] = "";
    });
    open(blank);
  };
  const startEdit = (item: ContentItem) => {
    if (table === "destinations") {
      void navigate({ to: "/admin/destinations/$id", params: { id: item.id } });
    } else mOpen.mutate(item);
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const row: any = { ...editing };
    if ("slug" in row) row.slug = slugify(String(row.slug || row.name || row.title || ""));
    flatFields.forEach((f) => {
      const value = row[f.name];
      if (f.type === "number" || f.name === "rating") {
        row[f.name] =
          value === "" || value == null ? (f.name === "sort_order" ? 0 : null) : Number(value);
      }
      if ((f.type === "array" || f.type === "images") && typeof value === "string") {
        row[f.name] = value
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
      }
    });
    mUpsert.mutate(row);
  };

  return (
    <div>
      <AdminPageHeader icon={section.icon} title={section.label} description={section.description}>
        <Button onClick={startCreate}>
          <Plus /> Add {section.singular}
        </Button>
      </AdminPageHeader>

      <ContentManager
        kind={table}
        singular={section.singular}
        plural={section.plural}
        groupLabel={section.groupLabel}
        search={search}
        onSearch={(next) => void setSearch({ search: next, replace: true, resetScroll: false })}
        onEdit={startEdit}
        deleteNote={
          table === "destinations"
            ? (items) =>
                items.some((i) => hasBuiltInDestination(i.path?.split("/").pop() ?? ""))
                  ? "The website has a built-in page for one of these places, which would show again after deleting. Unpublish it to keep it hidden."
                  : null
            : undefined
        }
      />

      <Dialog open={editing !== null} onOpenChange={(next) => !next && requestClose()}>
        <DialogContent className="max-h-[92vh] w-[96vw] max-w-[1400px] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing?.id ? `Edit ${section.singular}` : `New ${section.singular}`}
            </DialogTitle>
            <DialogDescription>Only published items show on your website.</DialogDescription>
          </DialogHeader>

          {editing && layout && (
            <form onSubmit={save} className="space-y-5 pt-2">
              <div className="space-y-4 rounded-lg border bg-muted/40 p-5">
                {layout.rows.map((row, ri) => (
                  <div key={ri} className={row.length > 1 ? "grid gap-4 sm:grid-cols-2" : ""}>
                    {row.map((f) => (
                      <FieldInput
                        key={f.name}
                        field={f}
                        value={editing[f.name]}
                        onChange={(v) => setEditing((prev: any) => ({ ...prev, [f.name]: v }))}
                        autosaveKey={`cms:rt:${table}:${editing.id || "new"}:${f.name}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={requestClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={mUpsert.isPending}>
                  {mUpsert.isPending ? "Saving…" : "Save"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <DiscardDialog open={discarding} onKeep={() => setDiscarding(false)} onDiscard={close} />
    </div>
  );
}

function DestinationField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const list = useServerFn(adminListContent);
  const { data } = useQuery({
    queryKey: ["admin", "content", "destinations"],
    queryFn: () => list({ data: { kind: "destinations" } }),
  });
  return (
    <div>
      <Label htmlFor="destination_id" className="mb-1.5 block">
        {label}
      </Label>
      <Select value={value ?? "none"} onValueChange={(v) => onChange(v === "none" ? null : v)}>
        <SelectTrigger id="destination_id">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Not linked</SelectItem>
          {(data ?? []).map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function FieldInput({
  field,
  value,
  onChange,
  autosaveKey,
}: {
  field: FieldDef;
  value: any;
  onChange: (v: any) => void;
  autosaveKey?: string;
}) {
  if (field.type === "bool") {
    return (
      <div className="flex items-center gap-2 pt-6">
        <Checkbox checked={!!value} onCheckedChange={(v) => onChange(!!v)} id={field.name} />
        <Label htmlFor={field.name} className="cursor-pointer">
          {field.label}
        </Label>
      </div>
    );
  }
  const iconEl =
    field.icon === "pin" ? (
      <MapPin className="w-4 h-4" />
    ) : field.icon === "hash" ? (
      <span className="text-xs">#</span>
    ) : null;

  if (field.type === "destination")
    return <DestinationField label={field.label} value={value} onChange={onChange} />;

  if (field.type === "select") {
    return (
      <div>
        <Label htmlFor={field.name} className="mb-1.5 block">
          {field.label}
        </Label>
        <Select value={value ? String(value) : ""} onValueChange={onChange}>
          <SelectTrigger id={field.name} className="capitalize">
            <SelectValue placeholder="Choose" />
          </SelectTrigger>
          <SelectContent>
            {(field.options ?? []).map((option) => (
              <SelectItem key={option} value={option} className="capitalize">
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  if (field.type === "image") {
    return <ImageField label={field.label} value={value ?? ""} onChange={onChange} />;
  }

  if (field.type === "images") {
    const arr = Array.isArray(value)
      ? (value as string[])
      : typeof value === "string" && value
        ? (value as string)
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    return <MultiImageUploader label={field.label} value={arr} onChange={onChange} />;
  }

  if (field.type === "rich") {
    return (
      <div>
        <Label className="mb-1.5 block">{field.label}</Label>
        <RichTextEditor
          value={value ?? ""}
          onChange={onChange}
          autosaveKey={autosaveKey}
          placeholder={field.placeholder}
        />
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={field.name} className="mb-1.5 block">
        {field.label}
      </Label>
      {field.type === "textarea" ? (
        <Textarea
          id={field.name}
          rows={4}
          value={value ?? ""}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.type === "array" ? (
        <Textarea
          id={field.name}
          rows={4}
          value={Array.isArray(value) ? (value as string[]).join("\n") : (value ?? "")}
          placeholder={field.placeholder ?? "One per line"}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.type === "number" ? (
        <div className="relative">
          {iconEl && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40">
              {iconEl}
            </span>
          )}
          <Input
            id={field.name}
            type="number"
            value={value ?? ""}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={iconEl ? "pl-9" : ""}
          />
        </div>
      ) : (
        <div className="relative">
          {iconEl && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40">
              {iconEl}
            </span>
          )}
          <Input
            id={field.name}
            required={REQUIRED.includes(field.name)}
            value={value ?? ""}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={iconEl ? "pl-9" : ""}
          />
        </div>
      )}
    </div>
  );
}

function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return <ImageUploader label={label} value={value} onChange={onChange} />;
}
