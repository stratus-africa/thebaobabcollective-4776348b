import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deleteCmsMedia, listCmsMedia, uploadCmsMedia } from "@/lib/media-storage";
import { z } from "zod";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(context: Ctx) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden");
}

const TABLES = [
  "journey_categories",
  "itineraries",
  "journal_articles",
  "lodges",
  "destinations",
  "testimonials",
  "faqs",
] as const;
type TableName = (typeof TABLES)[number];

const ListSchema = z.object({
  table: z.enum(TABLES),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(12),
  orderBy: z.string().default("sort_order"),
  orderDir: z.enum(["asc", "desc"]).default("asc"),
});
const UpsertSchema = z.object({
  table: z.enum(TABLES),
  row: z.record(z.string(), z.any()),
});
const DeleteSchema = z.object({ table: z.enum(TABLES), id: z.string().uuid() });

// Allow-list of sortable columns per table to prevent injection via orderBy
const SORTABLE: Record<TableName, string[]> = {
  journey_categories: ["sort_order", "title", "slug", "created_at", "updated_at"],
  itineraries: ["sort_order", "name", "price_from_usd", "created_at", "updated_at"],
  journal_articles: ["sort_order", "title", "published_at", "created_at", "updated_at"],
  lodges: ["sort_order", "name", "price_from_usd", "created_at", "updated_at"],
  destinations: ["sort_order", "name", "country", "region", "created_at", "updated_at"],
  testimonials: ["sort_order", "name", "rating", "created_at", "updated_at"],
  faqs: ["sort_order", "category", "created_at", "updated_at"],
};

export const adminList = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => ListSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const orderCol = SORTABLE[data.table].includes(data.orderBy) ? data.orderBy : "sort_order";
    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;
    const {
      data: rows,
      error,
      count,
    } = await context.supabase
      .from(data.table)
      .select("*", { count: "exact" })
      .order(orderCol, { ascending: data.orderDir === "asc", nullsFirst: false })
      .range(from, to);
    if (error) throw new Error(error.message);
    return { rows: rows ?? [], count: count ?? 0 };
  });

const UploadImageSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().regex(/^image\/(png|jpe?g|webp|gif|avif)$/i, "Unsupported image type"),
  base64: z.string().min(1),
});

export const adminUploadImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => UploadImageSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);

    const binary = atob(data.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

    if (bytes.length > 8 * 1024 * 1024) throw new Error("Image exceeds 8MB limit");

    const result = await uploadCmsMedia(context.supabase, data.filename, bytes, data.contentType);
    return result;
  });

// Delete a previously-uploaded media file so the storage stays in sync with
// the CMS. Accepts either the stored proxy URL (`/api/public/media/<path>`)
// or the raw bucket path (`cms/<name>` or `<name>` for legacy journal uploads).
const DeleteMediaSchema = z
  .object({
    url: z.string().min(1).optional(),
    path: z.string().min(1).optional(),
  })
  .refine((d) => Boolean(d.url || d.path), { message: "url or path required" });

export const adminDeleteMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => DeleteMediaSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    let mediaPath = data.path ?? "";
    if (!mediaPath && data.url) {
      const m = data.url.match(/\/api\/public\/media\/(.+)$/);
      if (m) mediaPath = m[1];
    }

    if (!mediaPath) return { ok: false as const };

    const ok = await deleteCmsMedia(context.supabase, mediaPath);
    return { ok };
  });

// List previously-uploaded media so the admin can reuse images without
// re-uploading. Walks both the `cms/` prefix (new uploads) and the bucket
// root (legacy journal uploads) and returns a stable, newest-first list.
const ListMediaSchema = z.object({
  search: z.string().trim().max(120).optional(),
  sort: z.enum(["newest", "oldest", "name-asc", "name-desc", "size-desc", "size-asc"]).optional(),
  limit: z.number().int().min(1).max(500).default(200),
  page: z.number().int().min(1).default(1).optional(),
  pageSize: z.number().int().min(1).max(500).default(24).optional(),
});

export const adminListMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => ListMediaSchema.parse(d ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);

    const files = await listCmsMedia(context.supabase, data.limit);

    let filtered = files;
    if (data.search) {
      const s = data.search.toLowerCase();
      filtered = filtered.filter((f) => f.name.toLowerCase().includes(s));
    }

    const sortKey = data.sort ?? "newest";
    filtered = [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "oldest":
          return new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
        case "name-asc":
          return a.name.localeCompare(b.name);
        case "name-desc":
          return b.name.localeCompare(a.name);
        case "size-desc":
          return b.size - a.size;
        case "size-asc":
          return a.size - b.size;
        case "newest":
        default:
          return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }
    });

    return filtered.slice(0, data.limit);
  });

export const adminUpsert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => UpsertSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const row = { ...data.row };
    // remove auto fields when blank id
    if (!row.id) delete row.id;
    const { data: saved, error } = await context.supabase.from(data.table).upsert(row).select().single();
    if (error) throw new Error(error.message);
    return saved;
  });

export const adminDelete = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => DeleteSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase.from(data.table).delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const GetSchema = z.object({ table: z.enum(TABLES), id: z.string().min(1) });

export const adminGet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => GetSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id);
    let query = context.supabase.from(data.table).select("*");
    if (isUuid) {
      query = query.eq("id", data.id);
    } else {
      query = query.or(`id.eq.${data.id},slug.eq.${data.id}`);
    }
    const { data: row, error } = await query.maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });

// ---- Bookings ----
export const adminListBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data } = await context.supabase.from("bookings").select("*").order("created_at", { ascending: false });
    return data ?? [];
  });

const BookingUpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "confirmed", "cancelled", "completed"]).optional(),
  payment_status: z.enum(["unpaid", "deposit_paid", "paid_in_full", "refunded"]).optional(),
});

export const adminUpdateBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => BookingUpdateSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { id, ...patch } = data;
    const { error } = await context.supabase.from("bookings").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---- Enquiries ----
const EnquiryListSchema = z.object({
  status: z.enum(["all", "new", "handled", "spam"]).default("all"),
  search: z.string().trim().max(120).optional(),
  limit: z.number().int().min(1).max(200).default(100),
});

export const adminListEnquiries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => EnquiryListSchema.parse(d ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    let q = context.supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(data.limit);
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.search) {
      const s = `%${data.search}%`;
      q = q.or(`name.ilike.${s},email.ilike.${s},message.ilike.${s},destination.ilike.${s},subject.ilike.${s}`);
    }
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);

    const messageIds = (rows ?? [])
      .map((r: any) => r.message_id as string | null)
      .filter((m): m is string => Boolean(m));
    const emailMap: Record<string, { status: string; error_message: string | null; created_at: string }> = {};
    if (messageIds.length) {
      // Delivery logs are readable by the server only, so signed-in reads always come back empty.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: logs } = await supabaseAdmin
        .from("email_send_log")
        .select("message_id, status, error_message, created_at")
        .in("message_id", messageIds)
        .order("created_at", { ascending: false });
      for (const l of (logs ?? []) as any[]) {
        const mid = l.message_id as string | null;
        if (mid && !emailMap[mid]) {
          emailMap[mid] = {
            status: l.status,
            error_message: l.error_message,
            created_at: l.created_at,
          };
        }
      }
    }
    return (rows ?? []).map((r: any) => ({
      ...r,
      email_status: r.message_id ? (emailMap[r.message_id] ?? null) : null,
    }));
  });

const EnquiryUpdateSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "handled", "spam"]),
});

export const adminUpdateEnquiry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => EnquiryUpdateSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const patch = {
      status: data.status,
      handled_at: data.status === "handled" ? new Date().toISOString() : null,
      handled_by: data.status === "handled" ? context.userId : null,
    };
    const { error } = await context.supabase
      .from("enquiries")
      .update(patch as any)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---- Private Travel ----
export const adminListPrivateTravel = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data } = await context.supabase
      .from("private_travel_requests")
      .select("*")
      .order("created_at", { ascending: false });
    return data ?? [];
  });

// ---- Newsletter ----
export const adminListSubscribers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data } = await context.supabase
      .from("newsletter_subscribers")
      .select("*")
      .order("created_at", { ascending: false });
    return data ?? [];
  });
