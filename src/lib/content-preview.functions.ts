import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { AdventuresSignature } from "@/lib/adventures.functions";
import type { Database } from "@/integrations/supabase/types";

type Row<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
type Previews = {
  destinations: Row<"destinations">;
  lodges: Row<"lodges">;
  journal_articles: Row<"journal_articles">;
};

const Input = z.object({
  kind: z.enum(["adventures", "destinations", "lodges", "journal_articles"]),
  slug: z.string().max(200),
  token: z.string().max(200),
});

/** Public, but answers only with a valid pass created by the administrator for this one item. */
const loadPreview = createServerFn({ method: "POST" })
  .validator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const { isPreviewTokenValid } = await import("./preview-link.server");
    if (!isPreviewTokenValid(data.token, data.kind, data.slug)) return null;
    if (data.kind === "adventures") {
      const { readAllAdventures } = await import("./adventures-store.server");
      const { signatures } = await readAllAdventures();
      return { adventure: signatures.find((a) => a.slug === data.slug) ?? null, row: null };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from(data.kind)
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) {
      console.error("[preview] read failed", error.message);
      throw new Error("The preview could not be loaded.");
    }
    return { adventure: null, row };
  });

export async function previewAdventure(
  slug: string,
  token: string,
): Promise<AdventuresSignature | null> {
  return (await loadPreview({ data: { kind: "adventures", slug, token } }))?.adventure ?? null;
}

export async function previewRow<K extends keyof Previews>(
  kind: K,
  slug: string,
  token: string,
): Promise<Previews[K] | null> {
  const result = await loadPreview({ data: { kind, slug, token } });
  return (result?.row as Previews[K] | null | undefined) ?? null;
}

/** Shared by the public detail pages. */
export const parsePreviewSearch = (search: Record<string, unknown>): { preview?: string } =>
  typeof search["preview"] === "string" && search["preview"] ? { preview: search["preview"] } : {};
