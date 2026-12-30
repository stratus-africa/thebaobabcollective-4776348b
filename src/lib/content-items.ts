/** Rules shared by every content list in the admin: status, filters, sorting and paging. */

export const TABLE_KINDS = [
  "destinations",
  "lodges",
  "journal_articles",
  "testimonials",
  "faqs",
  "itineraries",
  "journey_categories",
] as const;
export type TableKind = (typeof TABLE_KINDS)[number];
export type ContentKind = TableKind | "adventures";
export const CONTENT_KINDS = ["adventures", ...TABLE_KINDS] as const;

export type ContentStatus = "published" | "draft" | "scheduled" | "archived";
export const STATUS_LABELS: Record<ContentStatus, string> = {
  published: "Published",
  draft: "Draft",
  scheduled: "Scheduled",
  archived: "Archived",
};
/** A status is only offered where the website really acts on it. */
export const statusesFor = (kind: ContentKind): ContentStatus[] => {
  if (kind === "adventures") return ["published", "draft", "archived"];
  if (kind === "journal_articles") return ["published", "scheduled", "draft"];
  return ["published", "draft"];
};

export type ContentItem = {
  /** Record id, or the slug for adventures. */
  id: string;
  title: string;
  subtitle: string;
  image: string | null;
  status: ContentStatus;
  scheduledAt: string | null;
  updatedAt: string | null;
  /** Place in the website's display order. */
  order: number;
  group: string;
  /** null where the content type has no featured setting. */
  featured: boolean | null;
  completeness: { percent: number; missing: string[] } | null;
  /** Public page, or null when the content has no page of its own. */
  path: string | null;
  /** Extra text the search looks through. */
  search: string;
  /** Full text of testimonials and FAQs, which are previewed inside the admin. */
  body: string | null;
};

/** An article is live once its scheduled time has passed, even if nobody pressed Publish. */
export function articleStatus(
  article: { published: boolean; scheduled_at?: string | null },
  now = Date.now(),
): ContentStatus {
  if (article.published) return "published";
  const at = article.scheduled_at ? Date.parse(article.scheduled_at) : NaN;
  if (Number.isNaN(at)) return "draft";
  return at <= now ? "published" : "scheduled";
}

export const SORTS = {
  order: "Display order",
  updated: "Recently updated",
  "title-asc": "Name A to Z",
  "title-desc": "Name Z to A",
  incomplete: "Least complete",
} as const;
export type ContentSort = keyof typeof SORTS;

export type ContentSearch = {
  q?: string;
  status?: string;
  group?: string;
  /** "featured" or "missing" */
  only?: string;
  sort?: string;
  page?: string;
};
const SEARCH_KEYS = ["q", "status", "group", "only", "sort", "page"] as const;

export function parseContentSearch(search: Record<string, unknown>): ContentSearch {
  const result: ContentSearch = {};
  for (const key of SEARCH_KEYS) {
    const value = search[key];
    if ((typeof value === "string" && value) || typeof value === "number") {
      result[key] = String(value);
    }
  }
  return result;
}

const byTitle = (a: ContentItem, b: ContentItem) => a.title.localeCompare(b.title);
const time = (iso: string | null) => (iso ? Date.parse(iso) || 0 : 0);

export function filterContent(
  items: ContentItem[],
  search: ContentSearch,
  defaultSort: ContentSort,
) {
  const words = (search.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const found = items.filter((item) => {
    if (search.status && item.status !== search.status) return false;
    if (search.group && item.group !== search.group) return false;
    if (search.only === "featured" && !item.featured) return false;
    if (search.only === "missing" && (item.completeness?.percent ?? 100) >= 100) return false;
    const text = `${item.title} ${item.subtitle} ${item.search}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const sort = search.sort && search.sort in SORTS ? (search.sort as ContentSort) : defaultSort;
  const compare: Record<ContentSort, (a: ContentItem, b: ContentItem) => number> = {
    order: (a, b) => a.order - b.order || byTitle(a, b),
    updated: (a, b) => time(b.updatedAt) - time(a.updatedAt) || byTitle(a, b),
    "title-asc": byTitle,
    "title-desc": (a, b) => byTitle(b, a),
    incomplete: (a, b) =>
      (a.completeness?.percent ?? 100) - (b.completeness?.percent ?? 100) || byTitle(a, b),
  };
  return found.sort(compare[sort]);
}

export const ITEMS_PER_PAGE = 12;

/** Clamps to an existing page, so deleting the last item never leaves an empty screen. */
export function pageOf<T>(items: T[], requested: number, perPage = ITEMS_PER_PAGE) {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const page = Math.min(pages, Math.max(1, Math.floor(requested) || 1));
  const start = (page - 1) * perPage;
  return { page, pages, start, rows: items.slice(start, start + perPage) };
}
