import { normalizeAdventureSignatures, type AdventuresSignature } from "@/lib/adventures.functions";

/** Every saved adventure, drafts included. Callers check the administrator first. */
export async function readAllAdventures() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("adventures_page_blocks")
    .select("id, hero, cta, signatures, updated_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[adventures] read failed", error.message);
    throw new Error("Adventures could not be loaded.");
  }
  if (!data) throw new Error("The Adventures page has not been set up yet.");
  return {
    ...data,
    signatures: normalizeAdventureSignatures(data.signatures as unknown as AdventuresSignature[]),
  };
}

/**
 * Applies a change to the latest saved list. The save is refused when the record changed in the
 * meantime, because all adventures are stored together and would otherwise be overwritten.
 */
export async function changeAdventures<T>(
  userId: string,
  change: (list: AdventuresSignature[]) => { list: AdventuresSignature[]; result: T },
): Promise<T> {
  const current = await readAllAdventures();
  const { list, result } = change(current.signatures);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("adventures_page_blocks")
    .update({ signatures: list as never, updated_by: userId })
    .eq("id", current.id)
    .eq("updated_at", current.updated_at)
    .select("id");
  if (error) {
    console.error("[adventures] save failed", error.message);
    throw new Error("The change could not be saved.");
  }
  if (!data?.length) throw new Error("Adventures were changed elsewhere. Please try again.");
  return result;
}
