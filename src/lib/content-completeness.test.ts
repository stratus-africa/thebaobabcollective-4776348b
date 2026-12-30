import { describe, expect, it } from "vitest";
import { calculateCompleteness, destinationGaps } from "./content-completeness";

describe("content completeness", () => {
  it("scores an adventure from the fields that are actually filled in", () => {
    const base = {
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
    expect(calculateCompleteness(base).percent).toBe(50);
    expect(calculateCompleteness({ ...base, description: "<p>Text</p>" }).percent).toBe(65);
  });

  it("lists blank destination details and treats empty formatted text as blank", () => {
    expect(
      destinationGaps({ image: "/a.webp", description: "<p> </p>", country: "Kenya", region: "" }),
    ).toEqual(["Description", "Region"]);
  });
});
