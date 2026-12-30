import { describe, expect, it } from "vitest";
import { articleStatus, filterContent, pageOf, type ContentItem } from "./content-items";

const item = (title: string, extra: Partial<ContentItem> = {}): ContentItem => ({
  id: title,
  title,
  subtitle: "",
  image: null,
  status: "published",
  scheduledAt: null,
  updatedAt: null,
  order: 0,
  group: "",
  featured: false,
  completeness: null,
  path: null,
  search: "",
  body: null,
  ...extra,
});
const titles = (items: ContentItem[]) => items.map((i) => i.title);

describe("content lists", () => {
  it("shows a scheduled article as published once its time has passed", () => {
    const now = Date.parse("2026-12-30T09:00:00Z");
    const at = (scheduled_at: string | null) =>
      articleStatus({ published: false, scheduled_at }, now);
    expect(at("2026-12-30T10:00:00Z")).toBe("scheduled");
    expect(at("2026-12-30T09:00:00Z")).toBe("published");
    expect(at(null)).toBe("draft");
  });

  it("combines search words with status, featured and missing-content filters", () => {
    const list = [
      item("Diani Beach", { subtitle: "Kenya, Coast", featured: true }),
      item("Lamu", { subtitle: "Kenya, Coast", status: "draft" }),
      item("Amboseli", { completeness: { percent: 80, missing: ["Photo"] } }),
    ];
    expect(titles(filterContent(list, { q: "coast kenya" }, "order"))).toEqual([
      "Diani Beach",
      "Lamu",
    ]);
    expect(titles(filterContent(list, { q: "coast", status: "draft" }, "order"))).toEqual(["Lamu"]);
    expect(titles(filterContent(list, { only: "featured" }, "order"))).toEqual(["Diani Beach"]);
    expect(titles(filterContent(list, { only: "missing" }, "order"))).toEqual(["Amboseli"]);
  });

  it("sorts by the chosen order and falls back for unknown values", () => {
    const list = [
      item("B", { order: 1, updatedAt: "2026-01-01T00:00:00Z" }),
      item("A", { order: 2, updatedAt: "2026-02-01T00:00:00Z" }),
    ];
    expect(titles(filterContent(list, { sort: "nonsense" }, "order"))).toEqual(["B", "A"]);
    expect(titles(filterContent(list, { sort: "updated" }, "order"))).toEqual(["A", "B"]);
  });

  it("falls back to the last page when the requested one is gone", () => {
    expect(pageOf([1, 2, 3], 5, 2)).toMatchObject({ page: 2, pages: 2, rows: [3] });
    expect(pageOf([], 3, 2)).toMatchObject({ page: 1, rows: [] });
  });
});
