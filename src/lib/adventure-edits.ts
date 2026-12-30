import {
  buildAdventureSlug,
  slugifyAdventureSegment,
  type AdventuresSignature,
} from "@/lib/adventures.functions";

export type AdventureEdit =
  | { type: "status"; slugs: string[]; status: "published" | "draft" | "archived" }
  | { type: "delete"; slugs: string[] }
  | { type: "featured"; slug: string; featured: boolean }
  | { type: "duplicate"; slug: string }
  | { type: "move"; slug: string; to: number };

/** Applies one change to the latest saved adventures. Throws when the target no longer exists. */
export function editAdventures(
  list: AdventuresSignature[],
  edit: AdventureEdit,
  now: string,
): AdventuresSignature[] {
  if (edit.type === "status") {
    return list.map((a) =>
      edit.slugs.includes(a.slug) ? { ...a, status: edit.status, updatedAt: now } : a,
    );
  }
  if (edit.type === "delete") return list.filter((a) => !edit.slugs.includes(a.slug));

  const index = list.findIndex((a) => a.slug === edit.slug);
  const target = list[index];
  if (!target) throw new Error("This adventure no longer exists.");
  if (edit.type === "featured") {
    return list.map((a) =>
      a.slug === edit.slug ? { ...a, featured: edit.featured, updatedAt: now } : a,
    );
  }
  if (edit.type === "duplicate") {
    const name = `${target.name} (Copy)`;
    const copy: AdventuresSignature = {
      ...structuredClone(target),
      name,
      slug: buildAdventureSlug(
        name,
        list.map((a) => a.slug),
      ),
      status: "draft",
      featured: false,
      updatedAt: now,
    };
    return [...list, copy];
  }
  const rest = list.filter((a) => a.slug !== edit.slug);
  const to = Math.min(rest.length, Math.max(0, edit.to));
  return [...rest.slice(0, to), target, ...rest.slice(to)];
}

/**
 * Saves the editor's adventure. `originalSlug` is null for a new one.
 * A web address already used by another adventure is refused instead of overwriting it.
 */
export function putAdventure(
  list: AdventuresSignature[],
  originalSlug: string | null,
  adventure: AdventuresSignature,
  now: string,
): { list: AdventuresSignature[]; slug: string } {
  const others = list.filter((a) => a.slug !== originalSlug).map((a) => a.slug);
  const wanted = slugifyAdventureSegment(adventure.slug);
  // "new" is the address of the blank editor, so it can never belong to an adventure.
  if (wanted === "new" || others.includes(wanted)) {
    throw new Error(
      "Another adventure already uses this web address. Please choose a different one.",
    );
  }
  const slug = wanted || buildAdventureSlug(adventure.name, [...others, "new"]);
  const entry = { ...adventure, slug, updatedAt: now };
  if (originalSlug === null) return { list: [...list, entry], slug };
  if (!list.some((a) => a.slug === originalSlug)) {
    throw new Error("This adventure no longer exists.");
  }
  return { list: list.map((a) => (a.slug === originalSlug ? entry : a)), slug };
}
