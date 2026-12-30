import type { AdventuresSignature } from "@/lib/adventures.functions";

export type CompletenessResult = {
  percent: number;
  items: { label: string; done: boolean; weight: number }[];
};

const hasText = (value: string | null | undefined) =>
  Boolean(
    value
      ?.replace(/<[^>]*>/g, "")
      .replace(/&nbsp;/g, " ")
      .trim(),
  );
const hasItems = (value: unknown[] | null | undefined) => Boolean(value?.some(Boolean));

/** Weighted completeness of an adventure, shared by the Adventures list and the dashboard. */
export function calculateCompleteness(adv: AdventuresSignature): CompletenessResult {
  const items = [
    { label: "Hero Image", done: hasText(adv.image), weight: 15 },
    { label: "Alt Text", done: hasText(adv.imageAlt), weight: 5 },
    {
      label: "Core Details (Name, Region, Duration)",
      done: hasText(adv.name) && hasText(adv.region) && hasText(adv.nights),
      weight: 15,
    },
    { label: "Difficulty / Pacing", done: hasText(adv.difficulty), weight: 5 },
    { label: "Full Description", done: hasText(adv.description), weight: 15 },
    { label: "Highlights", done: hasItems(adv.highlights), weight: 15 },
    {
      label: "Inclusions & Exclusions",
      done: hasItems(adv.included) || hasItems(adv.notIncluded),
      weight: 10,
    },
    {
      label: "Experience & Travel Styles",
      done:
        hasItems(adv.experienceTypes) || hasItems(adv.travelStyles) || hasItems(adv.destinations),
      weight: 10,
    },
    { label: "Daily Itinerary", done: hasItems(adv.itinerary), weight: 10 },
  ];
  return {
    percent: Math.min(
      100,
      items.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0),
    ),
    items,
  };
}

export type DestinationContent = {
  image: string | null;
  description: string | null;
  country: string | null;
  region: string | null;
};

/** Names the basic destination details that are still blank. */
export function destinationGaps(row: DestinationContent): string[] {
  return [
    hasText(row.image) ? "" : "Featured image",
    hasText(row.description) ? "" : "Description",
    hasText(row.country) ? "" : "Country",
    hasText(row.region) ? "" : "Region",
  ].filter(Boolean);
}
