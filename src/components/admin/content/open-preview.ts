import { toast } from "sonner";
import { adminPreviewPath } from "@/lib/content-admin.functions";
import type { ContentKind, ContentStatus } from "@/lib/content-items";

const WITH_PAGES = ["adventures", "destinations", "lodges", "journal_articles"] as const;

/** Opens the public page in a new tab. Unpublished items get a one-hour preview link. */
export async function openPreview(kind: ContentKind, path: string, status: ContentStatus) {
  const pageKind = WITH_PAGES.find((k) => k === kind);
  if (status === "published" || !pageKind) {
    window.open(path, "_blank", "noopener");
    return;
  }
  // Opened before the request, because browsers block windows opened later.
  const tab = window.open("", "_blank");
  try {
    const { path: link } = await adminPreviewPath({ data: { kind: pageKind, path } });
    if (tab) tab.location.href = link;
    else toast.error("Your browser blocked the preview. Please allow pop-ups for this site.");
  } catch {
    tab?.close();
    toast.error("The preview could not be opened. Please try again.");
  }
}
