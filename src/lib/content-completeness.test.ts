import { describe, expect, it } from "vitest";
import {
  articleCompleteness,
  calculateCompleteness,
  destinationCompleteness,
  lodgeCompleteness,
  missingLabels,
} from "./content-completeness";

const adventure = {
  slug: "mara",
  name: "Mara",
  region: "Kenya",
  terrain: "",
  nights: "4 nights",
  difficulty: "Easy",
  image: "/mara.webp",
  description: "",
  highlights: ["Big cats"],
  included: [],
  notIncluded: [],
};

describe("content completeness", () => {
  it("scores an adventure from the fields that are actually filled in", () => {
    expect(calculateCompleteness(adventure).percent).toBe(40);
    expect(calculateCompleteness({ ...adventure, description: "<p>Text</p>" }).percent).toBe(55);
  });

  it("names what a destination is missing and treats empty formatted text as blank", () => {
    const result = destinationCompleteness({
      image: "/a.webp",
      description: "<p>&nbsp;</p>",
      short_description: "Beach",
      country: "Kenya",
      region: "",
      best_months: [],
      best_season: "Jul – Oct",
      seo_title: "Diani",
      seo_description: "Beach",
    });
    expect(missingLabels(result)).toEqual(["Description", "Region"]);
    expect(result.percent).toBe(70);
  });

  it("reaches exactly 100% on every checklist when everything is filled in", () => {
    const text = "x";
    const list = ["x"];
    const totals = [
      calculateCompleteness(adventure),
      destinationCompleteness({
        image: text,
        description: text,
        short_description: text,
        country: text,
        region: text,
        best_months: list,
        best_season: text,
        seo_title: text,
        seo_description: text,
      }),
      lodgeCompleteness({
        hero_image: text,
        description: text,
        location: text,
        destination_id: text,
        gallery: list,
        amenities: list,
        price_from_usd: 1,
        seo_title: text,
        seo_description: text,
      }),
      articleCompleteness({
        image: text,
        excerpt: text,
        content: list,
        category: text,
        author: text,
        date: text,
      }),
    ].map((r) => r.items.reduce((sum, item) => sum + item.weight, 0));
    expect(totals).toEqual([100, 100, 100, 100]);
  });
});
