import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CMS_MEDIA_BUCKET } from "@/lib/media-storage";
import { normalizeAdventureSignatures, type AdventuresSignature } from "@/lib/adventures.functions";
import {
  FAILED_EMAIL_STATUSES,
  buildAttention,
  describeSetting,
  failedNotificationIds,
  findBrokenImages,
  summarizeAdventures,
  summarizeDestinations,
} from "@/lib/dashboard-summary";
import { summarizeCounts } from "@/lib/enquiry-workflow";
import {
  REPORT_RANGES,
  addDays,
  createLocalClock,
  resolvePeriod,
  summarizeEnquiries,
  type EnquiryRow,
  type ReportRange,
} from "@/lib/enquiry-trends";

export type DashboardActivity = {
  kind:
    | "booking"
    | "enquiry"
    | "private"
    | "journal"
    | "adventure"
    | "destination"
    | "subscriber"
    | "settings";
  title: string;
  subtitle: string;
  at: string;
  to: string | null;
};

type Failable = { error: { message: string } | null };

/** A failed read must surface as an error, never as a count of zero. */
function assertLoaded(results: Failable[]) {
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    console.error("[dashboard] read failed:", failed.error.message);
    throw new Error("Dashboard data could not be loaded.");
  }
}

/** Enquiries whose notification email failed. Delivery logs are readable by the server only. */
async function loadFailedNotifications(): Promise<{ id: string; name: string }[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const failures = await supabaseAdmin
    .from("email_send_log")
    .select("message_id")
    .in("status", FAILED_EMAIL_STATUSES)
    .not("message_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(100);
  assertLoaded([failures]);
  const ids = [...new Set((failures.data ?? []).flatMap((r) => r.message_id ?? []))];
  if (!ids.length) return [];
  const [logs, enquiries] = await Promise.all([
    supabaseAdmin
      .from("email_send_log")
      .select("message_id, status, created_at")
      .in("message_id", ids),
    supabaseAdmin
      .from("enquiries")
      .select("id, name, message_id")
      .in("message_id", ids)
      .eq("status", "new")
      .is("archived_at", null),
  ]);
  assertLoaded([logs, enquiries]);
  const failed = failedNotificationIds(logs.data ?? []);
  return (enquiries.data ?? [])
    .filter((e) => e.message_id && failed.has(e.message_id))
    .map(({ id, name }) => ({ id, name }));
}

const MEDIA_LIST_LIMIT = 1000;

/** Names of all gallery files, or null when the list may be incomplete and proves nothing. */
async function loadGalleryFileNames(): Promise<Set<string> | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage
    .from(CMS_MEDIA_BUCKET)
    .list("", { limit: MEDIA_LIST_LIMIT });
  assertLoaded([{ error }]);
  if (!data || data.length >= MEDIA_LIST_LIMIT) return null;
  return new Set(data.map((file) => file.name));
}

export const adminDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.object({ today: z.string().date() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const total = { count: "exact", head: true } as const;
    const newest = { ascending: false } as const;
    const results = await Promise.all([
      db.rpc("enquiry_counts", { _today: data.today }),
      db
        .from("enquiries")
        .select("id, name, follow_up_on")
        .is("archived_at", null)
        .lt("follow_up_on", data.today)
        .order("follow_up_on")
        .limit(20),
      db.from("visitor_counter").select("total_count").limit(1).maybeSingle(),
      db.from("lodges").select("id", total),
      db.from("lodges").select("id", total).eq("published", true),
      db.from("journal_articles").select("id", total),
      db
        .from("journal_articles")
        .select("id", total)
        .eq("published", false)
        .is("scheduled_at", null),
      db.from("testimonials").select("id", total),
      db.from("faqs").select("id", total),
      db.from("newsletter_subscribers").select("id", total),
      db
        .from("destinations")
        .select("id, name, published, image, description, short_description, country, region, best_months, best_season, seo_title, seo_description, updated_at")
        .order("updated_at", newest),
      // The public Adventures page is built from these saved records.
      db.from("adventures_page_blocks").select("signatures").limit(1).maybeSingle(),
      db
        .from("bookings")
        .select("itinerary_name, guest_name, status, created_at")
        .order("created_at", newest)
        .limit(8),
      db
        .from("enquiries")
        .select("id, name, subject, created_at")
        .order("created_at", newest)
        .limit(8),
      db
        .from("private_travel_requests")
        .select("full_name, created_at")
        .order("created_at", newest)
        .limit(8),
      db
        .from("journal_articles")
        .select("title, published, updated_at")
        .order("updated_at", newest)
        .limit(8),
      db
        .from("newsletter_subscribers")
        .select("email, created_at")
        .order("created_at", newest)
        .limit(8),
      db
        .from("site_settings")
        .select("key, updated_at")
        .or("key.like.page_*,key.in.(branding,contact,currency,menu_config)")
        .order("updated_at", newest)
        .limit(8),
    ]);
    assertLoaded(results);
    const [
      enquiryCounts,
      overdueRows,
      visitors,
      lodges,
      lodgesPublished,
      journal,
      journalDrafts,
      testimonials,
      faqs,
      subscribers,
      destinationRows,
      adventuresPage,
      recentBookings,
      recentEnquiries,
      recentPrivate,
      recentJournal,
      recentSubscribers,
      recentSettings,
    ] = results;
    const [failedEmails, galleryFiles] = await Promise.all([
      loadFailedNotifications(),
      loadGalleryFileNames(),
    ]);

    const adventures = normalizeAdventureSignatures(
      (adventuresPage.data?.signatures ?? []) as unknown as AdventuresSignature[],
    );
    const destinations = destinationRows.data ?? [];

    const brokenImages = galleryFiles
      ? findBrokenImages(
          [...adventures, ...destinations].map((r) => r.image),
          galleryFiles,
        )
      : new Set<string>();

    const settingsActivity = new Map<string, DashboardActivity>();
    for (const row of recentSettings.data ?? []) {
      const { title, to } = describeSetting(row.key);
      // One save in Settings writes several records at the same moment.
      settingsActivity.set(`${title}|${row.updated_at}`, {
        kind: "settings",
        title,
        subtitle: "Website configuration",
        at: row.updated_at,
        to,
      });
    }

    const activity: DashboardActivity[] = [
      ...(recentBookings.data ?? []).map((r) => ({
        kind: "booking" as const,
        title: `Booking received: ${r.itinerary_name}`,
        subtitle: `${r.guest_name}, ${r.status}`,
        at: r.created_at,
        to: null,
      })),
      ...(recentEnquiries.data ?? []).map((r) => ({
        kind: "enquiry" as const,
        title: `Enquiry received: ${r.subject || "General"}`,
        subtitle: r.name,
        at: r.created_at,
        to: `/admin/enquiries?id=${r.id}`,
      })),
      ...(recentPrivate.data ?? []).map((r) => ({
        kind: "private" as const,
        title: "Private travel request received",
        subtitle: r.full_name,
        at: r.created_at,
        to: "/admin/private-travel",
      })),
      ...(recentJournal.data ?? []).map((r) => ({
        kind: "journal" as const,
        title: `Article updated: ${r.title}`,
        subtitle: r.published ? "Published" : "Not published",
        at: r.updated_at,
        to: "/admin/journal",
      })),
      ...adventures.flatMap((a) =>
        a.updatedAt
          ? [
              {
                kind: "adventure" as const,
                title: `Adventure updated: ${a.name}`,
                subtitle: a.status === "published" ? "Published" : "Not published",
                at: a.updatedAt,
                to: `/admin/adventures/${encodeURIComponent(a.slug)}`,
              },
            ]
          : [],
      ),
      ...destinations.slice(0, 8).map((r) => ({
        kind: "destination" as const,
        title: `Destination updated: ${r.name}`,
        subtitle: r.published ? "Published" : "Not published",
        at: r.updated_at,
        to: `/admin/destinations/${r.id}`,
      })),
      ...(recentSubscribers.data ?? []).map((r) => ({
        kind: "subscriber" as const,
        title: "New newsletter subscriber",
        subtitle: r.email,
        at: r.created_at,
        to: "/admin/subscribers",
      })),
      ...settingsActivity.values(),
    ]
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 8);

    const enquiries = summarizeCounts(enquiryCounts.data ?? []);
    const draftArticles = journalDrafts.count ?? 0;
    return {
      enquiries: {
        total: enquiries.total,
        new: enquiries.active.new,
        contacted: enquiries.active.contacted,
        confirmed: enquiries.confirmed,
        unresolved: enquiries.unresolved,
      },
      visits: visitors.data?.total_count ?? 0,
      adventures: summarizeAdventures(adventures),
      destinations: summarizeDestinations(destinations),
      lodges: { total: lodges.count ?? 0, published: lodgesPublished.count ?? 0 },
      journal: { total: journal.count ?? 0, drafts: draftArticles },
      testimonials: testimonials.count ?? 0,
      faqs: faqs.count ?? 0,
      subscribers: subscribers.count ?? 0,
      activity,
      attention: buildAttention({
        newEnquiries: enquiries.active.new,
        overdueFollowUps: {
          count: enquiries.overdue,
          records: (overdueRows.data ?? []).flatMap((r) =>
            r.follow_up_on ? [{ id: r.id, name: r.name, dueOn: r.follow_up_on }] : [],
          ),
        },
        failedEmails,
        adventures,
        destinations,
        draftArticles,
        brokenImages,
      }),
    };
  });

export type DashboardData = Awaited<ReturnType<typeof adminDashboard>>;

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const ReportSchema = z.object({
  range: z.enum(REPORT_RANGES.map((r) => r.value) as [ReportRange, ...ReportRange[]]),
  from: z.string().max(10).optional(),
  to: z.string().max(10).optional(),
  timeZone: z.string().max(64).refine(isTimeZone, "Unknown time zone"),
});

export const adminEnquiryReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => ReportSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: isAdmin } = await db.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const today = createLocalClock(data.timeZone)(new Date()).day;
    const period = resolvePeriod(data.range, today, data.from, data.to);
    // One spare day either side covers every time zone; the summary applies the exact local days.
    const start = `${addDays(period.prevFrom, -1)}T00:00:00Z`;
    const end = `${addDays(period.to, 2)}T00:00:00Z`;
    const rows: EnquiryRow[] = [];
    for (;;) {
      const { data: page, error } = await db
        .from("enquiries")
        .select("created_at, status, handled_at")
        .or(
          `and(created_at.gte.${start},created_at.lt.${end}),and(handled_at.gte.${start},handled_at.lt.${end})`,
        )
        .order("id")
        .range(rows.length, rows.length + 999);
      assertLoaded([{ error }]);
      if (!page?.length) break;
      rows.push(...page);
    }
    return summarizeEnquiries(rows, period, data.timeZone);
  });
