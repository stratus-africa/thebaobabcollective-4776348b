import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { describeSetting } from "@/lib/dashboard-summary";
import { resolveMediaObjectKey } from "@/lib/local-media";
import { MEDIA_ASSETS } from "@/lib/media-assets";
import {
  findMediaUses,
  type LibraryItem,
  type MediaSource,
  type MediaUse,
} from "@/lib/media-library";
import { CMS_MEDIA_BUCKET, listCmsMedia } from "@/lib/media-storage";

type AdminContext = { supabase: any; userId: string };

async function assertAdmin(context: AdminContext) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden");
}

const CONTENT_TABLES: {
  table: string;
  title: string;
  label: string;
  to: (id: string) => string;
}[] = [
  {
    table: "destinations",
    title: "name",
    label: "Destination",
    to: (id) => `/admin/destinations/${id}`,
  },
  { table: "lodges", title: "name", label: "Lodge", to: () => "/admin/content/lodges" },
  { table: "journal_articles", title: "title", label: "Article", to: () => "/admin/journal" },
  {
    table: "testimonials",
    title: "name",
    label: "Testimonial",
    to: () => "/admin/content/testimonials",
  },
  { table: "faqs", title: "question", label: "FAQ", to: () => "/admin/content/faqs" },
  { table: "itineraries", title: "name", label: "Journey", to: () => "/admin/content/itineraries" },
  {
    table: "journey_categories",
    title: "title",
    label: "Journey category",
    to: () => "/admin/content/journey_categories",
  },
];

/** Reads all content. Any failure stops the caller, so an image is never wrongly called unused. */
async function loadMediaUses(db: AdminContext["supabase"]): Promise<Map<string, MediaUse[]>> {
  const { readAllAdventures } = await import("./adventures-store.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const readTable = async (table: string) => {
    const rows: any[] = [];
    for (;;) {
      const { data, error } = await db
        .from(table)
        .select("*")
        .order("id")
        .range(rows.length, rows.length + 499);
      if (error) throw new Error("Image use could not be checked.");
      if (!data?.length) return rows;
      rows.push(...data);
    }
  };
  const [tables, adventures, settings] = await Promise.all([
    Promise.all(CONTENT_TABLES.map((t) => readTable(t.table))),
    readAllAdventures(),
    supabaseAdmin.from("site_settings").select("key, value"),
  ]);
  if (settings.error) throw new Error("Image use could not be checked.");

  const sources: MediaSource[] = [
    { label: "Built-in website image", to: null, content: MEDIA_ASSETS },
    {
      label: "Adventures page",
      to: "/admin/adventures",
      content: [adventures.hero, adventures.cta],
    },
    ...adventures.signatures.map((a) => ({
      label: `Adventure: ${a.name}`,
      to: `/admin/adventures/${encodeURIComponent(a.slug)}`,
      content: a,
    })),
    ...CONTENT_TABLES.flatMap((t, i) =>
      (tables[i] ?? []).map((row) => ({
        label: `${t.label}: ${row[t.title]}`,
        to: t.to(row.id),
        content: row,
      })),
    ),
    ...settings.data.map(({ key, value }) => {
      const { title, to } = describeSetting(key);
      return {
        label: title.replace(/^Page content updated: /, "Page: ").replace(/ updated$/, ""),
        to,
        content: value,
      };
    }),
  ];
  return findMediaUses(sources);
}

export const adminMediaLibrary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LibraryItem[]> => {
    await assertAdmin(context);
    const [files, uses] = await Promise.all([
      listCmsMedia(context.supabase, Infinity),
      loadMediaUses(context.supabase),
    ]);
    return files.map((file) => ({ ...file, usedIn: uses.get(file.name) ?? [] }));
  });

/** Deletes only images that nothing uses. The check runs again here, right before deleting. */
export const adminDeleteUnusedMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ paths: z.array(z.string().min(1).max(300)).min(1).max(500) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const uses = await loadMediaUses(context.supabase);
    const inUse: string[] = [];
    const removable = new Map<string, string>();
    const failed: string[] = [];
    for (const path of new Set(data.paths)) {
      const key = resolveMediaObjectKey(path);
      if (!key) failed.push(path);
      else if (uses.has(key)) inUse.push(path);
      else removable.set(key, path);
    }
    const deleted: string[] = [];
    if (removable.size) {
      const { data: gone, error } = await context.supabase.storage
        .from(CMS_MEDIA_BUCKET)
        .remove([...removable.keys()]);
      if (error) {
        console.error("[media] delete failed", error.message);
        throw new Error("The images could not be deleted. Please try again.");
      }
      const names = new Set((gone ?? []).map((file) => file.name));
      for (const [key, path] of removable) (names.has(key) ? deleted : failed).push(path);
    }
    return { deleted, inUse, failed };
  });
