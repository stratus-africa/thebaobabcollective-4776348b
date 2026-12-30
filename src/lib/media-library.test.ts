import { describe, expect, it } from "vitest";
import { filterMedia, findMediaUses, type LibraryItem } from "./media-library";

describe("media library", () => {
  it("finds images in fields, lists, formatted text and full web addresses", () => {
    const uses = findMediaUses([
      { label: "Lamu", to: "/a", content: { image: "/api/public/media/cms/1-lamu.webp" } },
      {
        label: "Home",
        to: "/b",
        content: {
          list: ["https://thebaobabcollective.co.uk/api/public/media/cms/2-hero.jpg?w=640"],
          html: '<img src="/api/public/media/old.png">',
        },
      },
      { label: "Diani", to: "/c", content: { image: "/api/public/media/cms/1-lamu.webp" } },
    ]);
    expect(uses.get("1-lamu.webp")?.map((u) => u.label)).toEqual(["Lamu", "Diani"]);
    expect([...uses.keys()].sort()).toEqual(["1-lamu.webp", "2-hero.jpg", "old.png"]);
  });

  it("does not confuse an image with another whose name merely contains it", () => {
    const uses = findMediaUses([
      { label: "x", to: null, content: "/api/public/media/cms/10-lion.webp" },
    ]);
    expect(uses.has("lion.webp")).toBe(false);
  });

  it("filters by name, file type and use", () => {
    const file = (name: string, contentType: string, used: boolean): LibraryItem => ({
      name,
      contentType,
      path: `cms/${name}`,
      url: "",
      size: 1,
      updated_at: "2026-01-01",
      usedIn: used ? [{ label: "x", to: null }] : [],
    });
    const items = [file("lion.jpg", "image/jpeg", true), file("lion.webp", "image/webp", false)];
    const names = (filter: Partial<Parameters<typeof filterMedia>[1]>) =>
      filterMedia(items, { search: "", type: "all", use: "all", sort: "name-asc", ...filter }).map(
        (i) => i.name,
      );
    expect(names({ search: "LION" })).toEqual(["lion.jpg", "lion.webp"]);
    expect(names({ type: "JPG" })).toEqual(["lion.jpg"]);
    expect(names({ use: "unused" })).toEqual(["lion.webp"]);
  });
});
