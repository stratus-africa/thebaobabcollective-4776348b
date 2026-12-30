import type { AdventuresSignature } from "@/lib/adventures.functions";
import { formatDay } from "@/lib/enquiry-trends";
import {
  calculateCompleteness,
  destinationCompleteness,
  missingLabels,
  type DestinationContent,
} from "@/lib/content-completeness";

export type RecordLink = { label: string; detail: string; to: string };

export type AttentionItem = {
  id: string;
  title: string;
  description: string;
  count: number;
  severity: "urgent" | "review" | "info";
  to: string;
  actionText: string;
  records: RecordLink[];
};

export type DestinationRow = DestinationContent & { id: string; name: string; published: boolean };

export function summarizeAdventures(list: AdventuresSignature[]) {
  const statusOf = (a: AdventuresSignature) => a.status ?? "published";
  return {
    total: list.length,
    published: list.filter((a) => statusOf(a) === "published").length,
    draft: list.filter((a) => statusOf(a) === "draft").length,
    needsUpdate: list.filter(
      (a) => statusOf(a) !== "archived" && calculateCompleteness(a).percent < 100,
    ).length,
  };
}

export function summarizeDestinations(rows: DestinationRow[]) {
  const published = rows.filter((r) => r.published).length;
  return {
    total: rows.length,
    published,
    unpublished: rows.length - published,
    incomplete: rows.filter((r) => destinationCompleteness(r).percent < 100).length,
  };
}

/**
 * Finds enquiries whose latest notification attempt failed. A retry that later succeeded clears it.
 * `logs` may be in any order.
 */
export function failedNotificationIds(
  logs: { message_id: string | null; status: string; created_at: string }[],
): Set<string> {
  const latest = new Map<string, { status: string; at: number }>();
  for (const log of logs) {
    if (!log.message_id) continue;
    const at = Date.parse(log.created_at);
    const seen = latest.get(log.message_id);
    if (!seen || at >= seen.at) latest.set(log.message_id, { status: log.status, at });
  }
  const failed = new Set(FAILED_EMAIL_STATUSES);
  return new Set([...latest].filter(([, v]) => failed.has(v.status)).map(([id]) => id));
}

export const FAILED_EMAIL_STATUSES = ["failed", "dlq", "bounced", "complained", "suppressed"];

const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

const MEDIA_PREFIX = "/api/public/media/cms/";

/** Picks the saved addresses that point at a Media Library file which no longer exists. */
export function findBrokenImages(
  images: (string | null | undefined)[],
  fileNames: Set<string>,
): Set<string> {
  const broken = new Set<string>();
  for (const image of images) {
    if (!image?.startsWith(MEDIA_PREFIX)) continue;
    const file = image.slice(MEDIA_PREFIX.length).split("?")[0] ?? "";
    if (file && !file.includes("/") && !fileNames.has(file)) broken.add(image);
  }
  return broken;
}

/** Builds the Action Required list. Only conditions found in the saved data are returned. */
export function buildAttention(input: {
  newEnquiries: number;
  overdueFollowUps: { count: number; records: { id: string; name: string; dueOn: string }[] };
  failedEmails: { id: string; name: string }[];
  adventures: AdventuresSignature[];
  destinations: DestinationRow[];
  draftArticles: number;
  /** Saved image addresses whose file is no longer in the Media Library. */
  brokenImages: Set<string>;
}): AttentionItem[] {
  const items: AttentionItem[] = [];
  const add = (item: AttentionItem) => {
    if (item.count > 0) items.push(item);
  };
  const live = input.adventures.filter((a) => a.status !== "archived");
  const adventureLink = (a: AdventuresSignature, detail: string): RecordLink => ({
    label: a.name || "Untitled adventure",
    detail,
    to: `/admin/adventures/${encodeURIComponent(a.slug)}`,
  });

  const failed = input.failedEmails;
  add({
    id: "failed-emails",
    title: `${plural(failed.length, "Notification email")} not delivered`,
    description: "You were not emailed about these enquiries",
    count: failed.length,
    severity: "urgent",
    to: "/admin/enquiries",
    actionText: "Review",
    records: failed.map((e) => ({
      label: e.name,
      detail: "Open enquiry",
      to: `/admin/enquiries?id=${e.id}`,
    })),
  });
  add({
    id: "new-enquiries",
    title: `Unanswered ${plural(input.newEnquiries, "enquiry", "enquiries")}`,
    description: "Waiting for a reply",
    count: input.newEnquiries,
    severity: "urgent",
    to: "/admin/enquiries?status=new",
    actionText: "Review",
    records: [],
  });
  const overdue = input.overdueFollowUps;
  add({
    id: "overdue-follow-ups",
    title: `Overdue ${plural(overdue.count, "follow-up")}`,
    description: "The follow-up date has passed",
    count: overdue.count,
    severity: "urgent",
    to: "/admin/enquiries?followUp=overdue",
    actionText: "Review",
    records: overdue.records.map((e) => ({
      label: e.name,
      detail: `Was due ${formatDay(e.dueOn, true)}`,
      to: `/admin/enquiries?id=${e.id}`,
    })),
  });
  const imageProblem = (image: string | null | undefined) =>
    !image?.trim()
      ? "No main photo added"
      : input.brokenImages.has(image)
        ? "The photo was deleted from the Media Library"
        : "";
  const noImage = live.filter((a) => imageProblem(a.image));
  add({
    id: "adventure-images",
    title: `${plural(noImage.length, "Adventure")} without a working image`,
    description: "Choose a new main photo",
    count: noImage.length,
    severity: "review",
    to: "/admin/adventures",
    actionText: "Open",
    records: noImage.map((a) => adventureLink(a, imageProblem(a.image))),
  });
  const brokenDestinations = input.destinations.filter((d) =>
    input.brokenImages.has(d.image ?? ""),
  );
  add({
    id: "destination-images",
    title: `${plural(brokenDestinations.length, "Destination")} without a working image`,
    description: "Choose a new main photo",
    count: brokenDestinations.length,
    severity: "review",
    to: "/admin/content/destinations",
    actionText: "Open",
    records: brokenDestinations.map((d) => ({
      label: d.name,
      detail: imageProblem(d.image),
      to: `/admin/destinations/${d.id}`,
    })),
  });
  const incomplete = live
    .map((a) => ({ a, check: calculateCompleteness(a) }))
    .filter(({ check }) => check.percent < 100);
  add({
    id: "adventure-content",
    title: `${plural(incomplete.length, "Adventure")} with missing content`,
    description: "Details still to be filled in",
    count: incomplete.length,
    severity: "review",
    to: "/admin/adventures?only=missing",
    actionText: "Open",
    records: incomplete.map(({ a, check }) =>
      adventureLink(
        a,
        `${check.percent}% complete. Missing: ${missingLabels(check).join(", ")}`,
      ),
    ),
  });
  const gaps = input.destinations
    .map((d) => ({ d, check: destinationCompleteness(d) }))
    .filter(({ check }) => check.percent < 100);
  add({
    id: "destination-content",
    title: `${plural(gaps.length, "Destination")} with missing content`,
    description: "Details still to be filled in",
    count: gaps.length,
    severity: "review",
    to: "/admin/content/destinations?only=missing",
    actionText: "Open",
    records: gaps.map(({ d, check }) => ({
      label: d.name,
      detail: `${check.percent}% complete. Missing: ${missingLabels(check).join(", ")}`,
      to: `/admin/destinations/${d.id}`,
    })),
  });
  const drafts = live.filter((a) => a.status === "draft");
  add({
    id: "adventure-drafts",
    title: `Unpublished ${plural(drafts.length, "adventure")}`,
    description: "Saved as drafts",
    count: drafts.length,
    severity: "info",
    to: "/admin/adventures?status=draft",
    actionText: "Open",
    records: drafts.map((a) => adventureLink(a, "Draft")),
  });
  add({
    id: "journal-drafts",
    title: `Unpublished journal ${plural(input.draftArticles, "article")}`,
    description: "Drafts with no publishing date",
    count: input.draftArticles,
    severity: "info",
    to: "/admin/journal?status=draft",
    actionText: "Open",
    records: [],
  });
  return items;
}

/** Readable name and editor link for a saved website setting. */
export function describeSetting(key: string): { title: string; to: string } {
  if (key === "menu_config") return { title: "Menu & navigation updated", to: "/admin/menu" };
  if (!key.startsWith("page_")) return { title: "Website settings updated", to: "/admin/settings" };
  const page = key.slice(5);
  if (page === "seo") return { title: "SEO settings updated", to: "/admin/pages/seo" };
  const words = page
    .replace(/_(index|page)$/, "")
    .replace(/_/g, " ")
    .replace(/^home /, "home: ")
    .replace(/^about /, "about: ");
  return {
    title: `Page content updated: ${words.charAt(0).toUpperCase()}${words.slice(1)}`,
    to: `/admin/pages/${page}`,
  };
}
