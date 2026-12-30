import type { AdventuresSignature } from "@/lib/adventures.functions";

type Place = { id?: string | null; slug: string; name: string; region: string };

/** Which adventures a destination page shows. Used by the website and the destination editor. */
export function adventureVisits(
  adventure: Pick<AdventuresSignature, "region" | "description" | "destinations">,
  place: Place,
): boolean {
  const name = place.name.toLowerCase();
  const linked = (adventure.destinations ?? []).map((d) => d.toLowerCase());
  if (linked.includes(name) || linked.includes(place.slug.toLowerCase())) return true;
  const region = (adventure.region || "").toLowerCase();
  return (
    region.includes(name) ||
    name.includes(region) ||
    region.includes(place.region.toLowerCase()) ||
    adventure.description.toLowerCase().includes(name)
  );
}

/** Which lodges a destination page shows: linked ones, or a matching location when none is linked. */
export function lodgeIsIn(
  lodge: { location: string | null; destination_id?: string | null },
  place: Place,
): boolean {
  if (lodge.destination_id) return lodge.destination_id === place.id;
  const location = (lodge.location || "").toLowerCase();
  return (
    location.includes(place.name.toLowerCase()) || location.includes(place.region.toLowerCase())
  );
}
