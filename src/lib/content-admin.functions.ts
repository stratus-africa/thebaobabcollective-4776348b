import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AdventuresSignature } from "@/lib/adventures.functions";
import { AdventureSchema } from "@/lib/adventures.functions";
import { editAdventures, putAdventure } from "@/lib/adventure-edits";
import {
  articleCompleteness,
  calculateCompleteness,
  destinationCompleteness,
  lodgeCompleteness,
  missingLabels,
  type CompletenessResult,
} from "@/lib/content-completeness";
import {
  CONTENT_KINDS,
  articleStatus,
  statusesFor,
  type ContentItem,
  type TableKind,
} from "@/lib/content-items";
import { adventureVisits, lodgeIsIn } from "@/lib/content-relations";
import { plainText } from "@/lib/plain-text";

type AdminContext = { supabase: any; userId: string };

async function assertAdmin(context: AdminContext) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden");
}

function check(error: { message: string } | null, message: string) {
  if (!error) return;
  console.error(`[content] ${message}`, error.message);
  throw new Error(message);
}

const summary = (result: CompletenessResult) => ({
  percent: result.percent,
  missing: missingLabels(result),
});
const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ");

const TABLES: Record<TableKind, { columns: string; toItem: (row: any) => Partial<ContentItem> }> = {
  destinations: {
    columns:
      "name, slug, country, region, image, description, short_description, best_months, best_season, seo_title, seo_description, featured",
    toItem: (r) => ({
      title: r.name,
      subtitle: join(r.region, r.country),
      image: r.image,
      group: r.region ?? "",
      featured: Boolean(r.featured),
      completeness: summary(destinationCompleteness(r)),
      path: `/destinations/${r.slug}`,
      search: `${r.slug} ${r.short_description ?? ""}`,
    }),
  },
  lodges: {
    columns:
      "name, slug, location, hero_image, description, gallery, amenities, price_from_usd, destination_id, seo_title, seo_description, destination:destinations(name)",
    toItem: (r) => ({
      title: r.name,
      subtitle: join(r.location, r.destination?.name),
      image: r.hero_image,
      group: r.location ?? "",
      completeness: summary(lodgeCompleteness(r)),
      path: `/lodges/${r.slug}`,
      search: r.slug,
    }),
  },
  journal_articles: {
    columns: "title, slug, category, author, date, excerpt, image, content, scheduled_at",
    toItem: (r) => ({
      title: r.title,
      subtitle: join(r.category, r.author && `by ${r.author}`),
      image: r.image,
      group: r.category ?? "",
      scheduledAt: r.scheduled_at,
      status: articleStatus(r),
      completeness: summary(articleCompleteness(r)),
      path: `/journal/${r.slug}`,
      search: `${r.slug} ${r.excerpt ?? ""}`,
    }),
  },
  testimonials: {
    columns: "name, location, quote, rating, trip_taken",
    toItem: (r) => ({
      title: r.name,
      subtitle: join(`${r.rating} out of 5 stars`, r.location, r.trip_taken),
      group: `${r.rating} stars`,
      search: plainText(r.quote),
      body: r.quote,
    }),
  },
  faqs: {
    columns: "question, answer, category",
    toItem: (r) => ({
      title: r.question,
      subtitle: plainText(r.answer).slice(0, 140),
      group: r.category,
      search: plainText(r.answer),
      body: r.answer,
    }),
  },
  itineraries: {
    columns: "name, slug, nights, image",
    toItem: (r) => ({
      title: r.name,
      subtitle: r.nights,
      image: r.image,
      group: r.nights,
      path: `/itineraries/${r.slug}`,
    }),
  },
  journey_categories: {
    columns: "title, slug, tagline, hero_image",
    toItem: (r) => ({ title: r.title, subtitle: r.tagline, image: r.hero_image }),
  },
};

function toItem(kind: TableKind, row: any): ContentItem {
  return {
    id: row.id,
    title: "",
    subtitle: "",
    image: null,
    status: row.published ? "published" : "draft",
    scheduledAt: null,
    updatedAt: row.updated_at,
    order: row.sort_order ?? 0,
    group: "",
    featured: null,
    completeness: null,
    path: null,
    search: "",
    body: null,
    ...TABLES[kind].toItem(row),
  };
}

function adventureItem(a: AdventuresSignature, index: number): ContentItem {
  return {
    id: a.slug,
    title: a.name,
    subtitle: join(a.region, a.nights, a.difficulty),
    image: a.image || null,
    status: a.status ?? "published",
    scheduledAt: null,
    updatedAt: a.updatedAt ?? null,
    order: index,
    group: a.region,
    featured: Boolean(a.featured),
    completeness: summary(calculateCompleteness(a)),
    path: `/adventures/${a.slug}`,
    search: [
      a.terrain,
      a.shortDescription,
      ...(a.destinations ?? []),
      ...(a.experienceTypes ?? []),
    ].join(" "),
    body: null,
  };
}

const Kind = z.enum(CONTENT_KINDS);

export const adminListContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ kind: Kind }).parse(d))
  .handler(async ({ data, context }): Promise<ContentItem[]> => {
    await assertAdmin(context);
    const { kind } = data;
    if (kind === "adventures") {
      const { readAllAdventures } = await import("./adventures-store.server");
      return (await readAllAdventures()).signatures.map(adventureItem);
    }
    const db: AdminContext["supabase"] = context.supabase;
    const items: ContentItem[] = [];
    for (;;) {
      const { data: page, error } = await db
        .from(kind)
        .select(`id, published, updated_at, sort_order, ${TABLES[kind].columns}`)
        .order("id")
        .range(items.length, items.length + 499);
      check(error, "The list could not be loaded.");
      if (!page?.length) return items;
      items.push(...page.map((row: any) => toItem(kind, row)));
    }
  });

const BulkSchema = z.object({
  kind: Kind,
  ids: z.array(z.string().min(1).max(200)).min(1).max(500),
  action: z.enum(["publish", "unpublish", "archive", "delete"]),
});
export type BulkAction = z.infer<typeof BulkSchema>["action"];

export const adminBulkContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => BulkSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { kind, action } = data;
    const ids = [...new Set(data.ids)];
    if (action === "archive" && !statusesFor(kind).includes("archived")) {
      throw new Error("This content can't be archived.");
    }

    if (kind === "adventures") {
      const { changeAdventures } = await import("./adventures-store.server");
      const now = new Date().toISOString();
      return changeAdventures(context.userId, (list) => ({
        list: editAdventures(
          list,
          action === "delete"
            ? { type: "delete", slugs: ids }
            : {
                type: "status",
                slugs: ids,
                status:
                  action === "publish" ? "published" : action === "archive" ? "archived" : "draft",
              },
          now,
        ),
        result: { changed: list.filter((a) => ids.includes(a.slug)).length },
      }));
    }

    const db: AdminContext["supabase"] = context.supabase;
    if (action === "delete") {
      const { data: gone, error } = await db.from(kind).delete().in("id", ids).select("id");
      check(error, "The selected items could not be deleted.");
      return { changed: gone?.length ?? 0 };
    }
    const published = action === "publish";
    const patch: Record<string, unknown> = { published };
    if (kind === "journal_articles") {
      // A schedule left in place would put an unpublished article live again.
      patch["scheduled_at"] = null;
      if (!published) patch["published_at"] = null;
    }
    const { data: saved, error } = await db.from(kind).update(patch).in("id", ids).select("id");
    check(error, "The change could not be saved.");
    if (published && kind === "journal_articles") {
      const dated = await db
        .from(kind)
        .update({ published_at: new Date().toISOString() })
        .in("id", ids)
        .is("published_at", null);
      check(dated.error, "The publishing date could not be saved.");
    }
    return { changed: saved?.length ?? 0 };
  });

const ArrangeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("featured"), slug: z.string(), featured: z.boolean() }),
  z.object({ type: z.literal("duplicate"), slug: z.string() }),
  z.object({ type: z.literal("move"), slug: z.string(), to: z.number().int().min(0) }),
]);
export type ArrangeAdventure = z.infer<typeof ArrangeSchema>;

export const adminArrangeAdventures = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => ArrangeSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { changeAdventures } = await import("./adventures-store.server");
    const now = new Date().toISOString();
    return changeAdventures(context.userId, (list) => ({
      list: editAdventures(list, data, now),
      result: { ok: true },
    }));
  });

/** Hero, closing section and every adventure, drafts included. */
export const adminGetAdventures = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { readAllAdventures } = await import("./adventures-store.server");
    const { signatures, hero, cta } = await readAllAdventures();
    return {
      signatures,
      hero: hero as Record<string, string | number>,
      cta: cta as Record<string, string>,
    };
  });

export const adminSaveAdventure = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ originalSlug: z.string().nullable(), adventure: AdventureSchema }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (!data.adventure.name.trim()) throw new Error("Please enter an adventure name.");
    const { changeAdventures } = await import("./adventures-store.server");
    const now = new Date().toISOString();
    return changeAdventures(context.userId, (list) => {
      const saved = putAdventure(list, data.originalSlug, data.adventure, now);
      return { list: saved.list, result: { slug: saved.slug } };
    });
  });

/** The website address of an item, with a one-hour pass when it isn't published. */
export const adminPreviewPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        kind: z.enum(["adventures", "destinations", "lodges", "journal_articles"]),
        path: z.string().regex(/^\/(adventures|destinations|lodges|journal)\/[^/?#]+$/),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { createPreviewToken } = await import("./preview-link.server");
    const slug = data.path.split("/")[2] ?? "";
    return { path: `${data.path}?preview=${createPreviewToken(data.kind, slug)}` };
  });

/** What a destination page links to, for the destination editor. */
export const adminDestinationRelations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { readAllAdventures } = await import("./adventures-store.server");
    const [place, lodges, adventures] = await Promise.all([
      context.supabase
        .from("destinations")
        .select("id, slug, name, region")
        .eq("id", data.id)
        .maybeSingle(),
      context.supabase.from("lodges").select("id, name, location, destination_id").order("name"),
      readAllAdventures(),
    ]);
    check(place.error ?? lodges.error, "Related content could not be loaded.");
    const destination = place.data;
    if (!destination) return { adventures: [], lodges: [] };
    return {
      adventures: adventures.signatures
        .filter((a) => a.status !== "archived" && adventureVisits(a, destination))
        .map((a) => ({ slug: a.slug, name: a.name })),
      lodges: (lodges.data ?? [])
        .filter((l) => lodgeIsIn(l, destination))
        .map((l) => ({ id: l.id, name: l.name })),
    };
  });
