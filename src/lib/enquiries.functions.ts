import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  ALL_STATUSES,
  PRIORITIES,
  WORKFLOW_STATUSES,
  anyColumnContains,
  containsPattern,
  summarizeCounts,
  type EnquiryStatus,
} from "@/lib/enquiry-workflow";

export const ENQUIRIES_PER_PAGE = 20;

const day = z.string().date();

/** Logs the technical reason and gives the administrator a readable one. */
function check(error: { message: string } | null, message: string) {
  if (!error) return;
  console.error(`[enquiries] ${message}`, error.message);
  throw new Error(message);
}

type EmailLog = {
  message_id: string | null;
  status: string;
  error_message: string | null;
  created_at: string;
};

/** Newest first. Delivery logs are readable by the server only. */
async function loadEmailLogs(messageIds: string[]): Promise<EmailLog[] | null> {
  if (!messageIds.length) return [];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("email_send_log")
    .select("message_id, status, error_message, created_at")
    .in("message_id", messageIds)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    // Enquiries stay usable; the screen says the email status is unavailable.
    console.error("[enquiries] email log failed", error.message);
    return null;
  }
  return data;
}

const ListSchema = z.object({
  /** "archived" lists archived enquiries of every status; all others leave them out. */
  status: z.enum(["all", "archived", ...ALL_STATUSES] as [string, ...string[]]).default("all"),
  priority: z.enum(PRIORITIES).optional(),
  followUp: z.enum(["overdue", "upcoming"]).optional(),
  search: z.string().trim().max(120).optional(),
  destination: z.string().trim().max(120).optional(),
  travelDates: z.string().trim().max(120).optional(),
  receivedFrom: z.string().datetime().optional(),
  receivedBefore: z.string().datetime().optional(),
  today: day,
  page: z.number().int().min(1).max(100_000).default(1),
});
export type EnquiryListInput = z.input<typeof ListSchema>;

export const adminListEnquiries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => ListSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const fetchPage = (page: number) => {
      let q = db
        .from("enquiries")
        .select(
          "id, name, email, phone, destination, travel_dates, adults, children, budget, trip_type, status, priority, archived_at, follow_up_on, created_at, message_id",
          { count: "exact" },
        );
      if (data.status === "archived") q = q.not("archived_at", "is", null);
      else {
        q = q.is("archived_at", null);
        if (data.status !== "all") q = q.eq("status", data.status);
      }
      if (data.priority) q = q.eq("priority", data.priority);
      if (data.followUp === "overdue") q = q.lt("follow_up_on", data.today);
      if (data.followUp === "upcoming") q = q.gte("follow_up_on", data.today);
      if (data.search) {
        q = q.or(
          anyColumnContains(
            ["name", "email", "phone", "destination", "subject", "message"],
            data.search,
          ),
        );
      }
      if (data.destination) q = q.ilike("destination", containsPattern(data.destination));
      if (data.travelDates) q = q.ilike("travel_dates", containsPattern(data.travelDates));
      if (data.receivedFrom) q = q.gte("created_at", data.receivedFrom);
      if (data.receivedBefore) q = q.lt("created_at", data.receivedBefore);
      if (data.followUp) q = q.order("follow_up_on", { ascending: true });
      const from = (page - 1) * ENQUIRIES_PER_PAGE;
      return q
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, from + ENQUIRIES_PER_PAGE - 1);
    };

    let page = data.page;
    let result = await fetchPage(page);
    // PGRST103: the page no longer exists, for example after archiving its last enquiry.
    if (page > 1 && (result.error?.code === "PGRST103" || result.data?.length === 0)) {
      page = 1;
      result = await fetchPage(page);
    }
    check(result.error, "Enquiries could not be loaded.");
    const rows = result.data ?? [];

    const logs = await loadEmailLogs(rows.flatMap((r) => r.message_id ?? []));
    return {
      page,
      total: result.count ?? 0,
      rows: rows.map(({ message_id, ...r }) => ({
        ...r,
        email_status:
          logs === null
            ? { status: "unknown", error_message: null }
            : (message_id && logs.find((l) => l.message_id === message_id)) || null,
      })),
    };
  });
export type EnquiryListRow = Awaited<ReturnType<typeof adminListEnquiries>>["rows"][number];

export const adminEnquiryCounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ today: day }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { data: rows, error } = await db.rpc("enquiry_counts", { _today: data.today });
    check(error, "Enquiry totals could not be loaded.");
    return summarizeCounts(rows ?? []);
  });

export const adminGetEnquiry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ id: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    if (!z.string().uuid().safeParse(data.id).success) return null;

    const newest = { ascending: false } as const;
    const [enquiry, notes, followUps, events] = await Promise.all([
      db.from("enquiries").select("*").eq("id", data.id).maybeSingle(),
      db.from("enquiry_notes").select("*").eq("enquiry_id", data.id).order("created_at", newest),
      db
        .from("enquiry_followups")
        .select("*")
        .eq("enquiry_id", data.id)
        .order("created_at", newest),
      db.from("enquiry_events").select("*").eq("enquiry_id", data.id).order("created_at", newest),
    ]);
    for (const r of [enquiry, notes, followUps, events]) {
      check(r.error, "This enquiry could not be loaded.");
    }
    if (!enquiry.data) return null;
    const { handled_by: _by, ...details } = enquiry.data;
    return {
      enquiry: details,
      notes: notes.data ?? [],
      followUps: followUps.data ?? [],
      events: events.data ?? [],
      /** null when the delivery log could not be read. */
      emails: await loadEmailLogs(details.message_id ? [details.message_id] : []),
    };
  });
export type EnquiryDetails = NonNullable<Awaited<ReturnType<typeof adminGetEnquiry>>>;

const UpdateSchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(WORKFLOW_STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    archived: z.boolean().optional(),
  })
  .refine((d) => d.status || d.priority || d.archived !== undefined, "Nothing to update");

/** The database records each change in the history and when the enquiry was first answered. */
export const adminUpdateEnquiry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => UpdateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const patch: {
      status?: EnquiryStatus;
      priority?: string;
      archived_at?: string | null;
    } = {};
    if (data.status) patch.status = data.status;
    if (data.priority) patch.priority = data.priority;
    if (data.archived !== undefined) {
      patch.archived_at = data.archived ? new Date().toISOString() : null;
    }
    const { data: saved, error } = await db
      .from("enquiries")
      .update(patch)
      .eq("id", data.id)
      .select("id");
    check(error, "The change could not be saved.");
    if (!saved?.length) throw new Error("This enquiry no longer exists.");
    return { ok: true };
  });

export const adminAddEnquiryNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ enquiryId: z.string().uuid(), note: z.string().trim().min(1).max(4000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { error } = await db
      .from("enquiry_notes")
      .insert({ enquiry_id: data.enquiryId, note: data.note });
    check(error, "The note could not be saved.");
    return { ok: true };
  });

/** Sets the open follow-up's date, or starts a new follow-up when none is open. */
export const adminScheduleFollowUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ enquiryId: z.string().uuid(), dueOn: day }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const moved = await db
      .from("enquiry_followups")
      .update({ due_on: data.dueOn })
      .eq("enquiry_id", data.enquiryId)
      .is("completed_at", null)
      .select("id");
    check(moved.error, "The follow-up could not be saved.");
    if (!moved.data?.length) {
      const { error } = await db
        .from("enquiry_followups")
        .insert({ enquiry_id: data.enquiryId, due_on: data.dueOn });
      check(error, "The follow-up could not be saved.");
    }
    return { ok: true };
  });

export const adminCompleteFollowUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ id: z.string().uuid(), outcome: z.string().trim().min(1).max(2000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { data: saved, error } = await db
      .from("enquiry_followups")
      .update({ outcome: data.outcome, completed_at: new Date().toISOString() })
      .eq("id", data.id)
      .is("completed_at", null)
      .select("id");
    check(error, "The outcome could not be saved.");
    if (!saved?.length) throw new Error("This follow-up was already completed.");
    return { ok: true };
  });
