import type { AdventuresSignature } from "@/lib/adventures.functions";
import { plainText } from "@/lib/plain-text";

export type CompletenessResult = {
  percent: number;
  items: { label: string; done: boolean; weight: number }[];
};

const hasText = (value: string | null | undefined) => Boolean(plainText(value).trim());
const hasItems = (value: unknown[] | null | undefined) => Boolean(value?.some(Boolean));

/** Weights of each checklist add up to 100. */
function score(checks: [label: string, weight: number, done: boolean][]): CompletenessResult {
  return {
    percent: checks.reduce((sum, [, weight, done]) => sum + (done ? weight : 0), 0),
    items: checks.map(([label, weight, done]) => ({ label, weight, done })),
  };
}

export const missingLabels = (result: CompletenessResult) =>
  result.items.filter((item) => !item.done).map((item) => item.label);

/** Shared by the Adventures list, its editor and the dashboard. */
export function calculateCompleteness(adv: AdventuresSignature): CompletenessResult {
  return score([
    ["Main photo", 15, hasText(adv.image)],
    ["Photo description", 5, hasText(adv.imageAlt)],
    [
      "Name, region and nights",
      10,
      hasText(adv.name) && hasText(adv.region) && hasText(adv.nights),
    ],
    ["Difficulty", 5, hasText(adv.difficulty)],
    ["Description", 15, hasText(adv.description)],
    ["Highlights", 10, hasItems(adv.highlights)],
    ["Gallery photos", 5, hasItems(adv.gallery)],
    ["Destinations", 10, hasItems(adv.destinations)],
    ["What's included", 5, hasItems(adv.included) || hasItems(adv.notIncluded)],
    ["Categories", 5, hasItems(adv.experienceTypes) || hasItems(adv.travelStyles)],
    ["Daily itinerary", 5, hasItems(adv.itinerary)],
    ["Search title", 5, hasText(adv.seoTitle)],
    ["Search description", 5, hasText(adv.seoDescription)],
  ]);
}

export type DestinationContent = {
  image: string | null;
  description: string | null;
  short_description: string | null;
  country: string | null;
  region: string | null;
  best_months: string[] | null;
  best_season: string | null;
  seo_title: string | null;
  seo_description: string | null;
};

/** Shared by the Destinations list, its editor and the dashboard. */
export function destinationCompleteness(d: DestinationContent): CompletenessResult {
  return score([
    ["Main photo", 20, hasText(d.image)],
    ["Description", 20, hasText(d.description)],
    ["Short description", 15, hasText(d.short_description)],
    ["Country", 10, hasText(d.country)],
    ["Region", 10, hasText(d.region)],
    ["Best time to visit", 10, hasItems(d.best_months) || hasText(d.best_season)],
    ["Search title", 7, hasText(d.seo_title)],
    ["Search description", 8, hasText(d.seo_description)],
  ]);
}

export type LodgeContent = {
  hero_image: string | null;
  description: string | null;
  location: string | null;
  destination_id: string | null;
  gallery: string[] | null;
  amenities: string[] | null;
  price_from_usd: number | null;
  seo_title: string | null;
  seo_description: string | null;
};

export function lodgeCompleteness(l: LodgeContent): CompletenessResult {
  return score([
    ["Main photo", 20, hasText(l.hero_image)],
    ["Description", 20, hasText(l.description)],
    ["Location", 10, hasText(l.location)],
    ["Destination", 10, hasText(l.destination_id)],
    ["Gallery photos", 10, hasItems(l.gallery)],
    ["Amenities", 10, hasItems(l.amenities)],
    ["Price", 10, Boolean(l.price_from_usd)],
    ["Search title", 5, hasText(l.seo_title)],
    ["Search description", 5, hasText(l.seo_description)],
  ]);
}

export type ArticleContent = {
  image: string | null;
  excerpt: string | null;
  content: string[] | null;
  category: string | null;
  author: string | null;
  date: string | null;
};

export function articleCompleteness(a: ArticleContent): CompletenessResult {
  return score([
    ["Main photo", 20, hasText(a.image)],
    ["Excerpt", 20, hasText(a.excerpt)],
    ["Article text", 30, Boolean(a.content?.some((line) => line.trim()))],
    ["Category", 10, hasText(a.category)],
    ["Author", 10, hasText(a.author)],
    ["Display date", 10, hasText(a.date)],
  ]);
}
