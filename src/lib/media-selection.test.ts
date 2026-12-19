import { describe, expect, it, vi } from "vitest";
import { deleteSelectedMedia, toggleMediaSelection } from "./media-selection";

describe("media bulk selection", () => {
  it("selects a page without dropping selections from other pages or duplicating images", () => {
    expect(toggleMediaSelection(["cms/a.webp"], ["cms/a.webp", "cms/b.webp"], true))
      .toEqual(["cms/a.webp", "cms/b.webp"]);
  });
  it("deselects only the requested images", () => {
    expect(toggleMediaSelection(["cms/a.webp", "cms/b.webp"], ["cms/b.webp"], false))
      .toEqual(["cms/a.webp"]);
  });
  it("deletes only selected images and attempts each image once", async () => {
    const remove = vi.fn().mockResolvedValue({ ok: true });
    expect(await deleteSelectedMedia(["cms/a.webp", "cms/a.webp", "cms/b.webp"], remove))
      .toEqual({ deleted: ["cms/a.webp", "cms/b.webp"], failed: [] });
    expect(remove.mock.calls).toEqual([["cms/a.webp"], ["cms/b.webp"]]);
  });
  it("keeps rejected and unsuccessful deletions available for retry", async () => {
    const remove = vi.fn().mockResolvedValueOnce({ ok: false })
      .mockRejectedValueOnce(new Error("Storage unavailable")).mockResolvedValueOnce({ ok: true });
    expect(await deleteSelectedMedia(["a", "b", "c"], remove))
      .toEqual({ deleted: ["c"], failed: ["a", "b"] });
  });
});