/** Rules of the Media Library: where images are used, and how the list is filtered. */

export type MediaUse = { label: string; to: string | null };
export type MediaSource = MediaUse & { content: unknown };

const MEDIA_ADDRESS = /\/api\/public\/media\/(?:cms\/)?([^"'\\\s?#<>()/]+)/g;

/** Maps each image file name to the places whose saved content points at it. */
export function findMediaUses(sources: MediaSource[]): Map<string, MediaUse[]> {
  const uses = new Map<string, MediaUse[]>();
  for (const { label, to, content } of sources) {
    const names = new Set<string>();
    for (const [, name] of (JSON.stringify(content) ?? "").matchAll(MEDIA_ADDRESS)) {
      if (!name) continue;
      try {
        names.add(decodeURIComponent(name));
      } catch {
        names.add(name);
      }
    }
    for (const name of names) uses.set(name, [...(uses.get(name) ?? []), { label, to }]);
  }
  return uses;
}

export type LibraryItem = {
  name: string;
  path: string;
  url: string;
  size: number;
  contentType: string;
  updated_at: string;
  usedIn: MediaUse[];
};

export const MEDIA_SORTS = {
  newest: "Newest first",
  oldest: "Oldest first",
  "name-asc": "Name A to Z",
  "name-desc": "Name Z to A",
  "size-desc": "Largest first",
  "size-asc": "Smallest first",
} as const;
export type MediaSort = keyof typeof MEDIA_SORTS;

export const fileType = (item: Pick<LibraryItem, "contentType">) =>
  item.contentType.replace("image/", "").replace("jpeg", "jpg").toUpperCase();

export function filterMedia(
  items: LibraryItem[],
  filter: { search: string; type: string; use: string; sort: MediaSort },
): LibraryItem[] {
  const term = filter.search.trim().toLowerCase();
  const compare: Record<MediaSort, (a: LibraryItem, b: LibraryItem) => number> = {
    newest: (a, b) => b.updated_at.localeCompare(a.updated_at),
    oldest: (a, b) => a.updated_at.localeCompare(b.updated_at),
    "name-asc": (a, b) => a.name.localeCompare(b.name),
    "name-desc": (a, b) => b.name.localeCompare(a.name),
    "size-desc": (a, b) => b.size - a.size,
    "size-asc": (a, b) => a.size - b.size,
  };
  return items
    .filter(
      (item) =>
        item.name.toLowerCase().includes(term) &&
        (filter.type === "all" || fileType(item) === filter.type) &&
        (filter.use === "all" || (filter.use === "used") === item.usedIn.length > 0),
    )
    .sort(compare[filter.sort]);
}
