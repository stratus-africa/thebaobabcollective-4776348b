import { describe, expect, it } from "vitest";
import { toggleMediaSelection } from "./media-selection";

describe("media bulk selection", () => {
  it("selects a page without dropping selections from other pages or duplicating images", () => {
    expect(toggleMediaSelection(["cms/a.webp"], ["cms/a.webp", "cms/b.webp"], true)).toEqual([
      "cms/a.webp",
      "cms/b.webp",
    ]);
  });
  it("deselects only the requested images", () => {
    expect(toggleMediaSelection(["cms/a.webp", "cms/b.webp"], ["cms/b.webp"], false)).toEqual([
      "cms/a.webp",
    ]);
  });
});
