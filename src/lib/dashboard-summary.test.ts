import { describe, expect, it } from "vitest";
import {
  buildAttention,
  findBrokenImages,
  failedNotificationIds,
  summarizeDestinations,
} from "./dashboard-summary";

const nothing = {
  newEnquiries: 0,
  overdueFollowUps: { count: 0, records: [] },
  failedEmails: [],
  adventures: [],
  destinations: [],
  draftArticles: 0,
  brokenImages: new Set<string>(),
};
const place = {
  id: "1",
  name: "Malindi",
  image: "/m.webp",
  country: "Kenya",
  region: "Coast",
  short_description: "Coast",
  best_months: ["Jan"],
  best_season: "Jan",
  seo_title: "Malindi",
  seo_description: "Coast",
};

describe("dashboard summary", () => {
  it("shows no actions when nothing in the data needs one", () => {
    expect(buildAttention(nothing)).toEqual([]);
  });

  it("links an incomplete destination to its own editor and names what is missing", () => {
    const [item] = buildAttention({
      ...nothing,
      destinations: [{ ...place, published: true, description: "" }],
    });
    expect(item?.count).toBe(1);
    expect(item?.records).toEqual([
      { label: "Malindi", detail: "80% complete. Missing: Description", to: "/admin/destinations/1" },
    ]);
  });

  it("flags a photo only when its gallery file is gone", () => {
    const kept = "/api/public/media/cms/kept.webp";
    const gone = "/api/public/media/cms/gone.webp";
    const brokenImages = findBrokenImages(
      [kept, gone, "https://example.com/a.jpg", "", null],
      new Set(["kept.webp"]),
    );
    expect([...brokenImages]).toEqual([gone]);
    const items = buildAttention({
      ...nothing,
      brokenImages,
      destinations: [{ ...place, image: gone, published: true, description: "Coast" }],
    });
    expect(items.map((i) => [i.id, i.count])).toEqual([["destination-images", 1]]);
  });

  it("links an overdue follow-up to its enquiry", () => {
    const [item] = buildAttention({
      ...nothing,
      overdueFollowUps: { count: 1, records: [{ id: "e1", name: "Amina", dueOn: "2026-12-29" }] },
    });
    expect(item).toMatchObject({
      count: 1,
      severity: "urgent",
      to: "/admin/enquiries?followUp=overdue",
      records: [
        { label: "Amina", detail: "Was due 29 Dec 2026", to: "/admin/enquiries?id=e1" },
      ],
    });
  });

  it("counts published, unpublished and incomplete destinations", () => {
    expect(
      summarizeDestinations([
        { ...place, published: true, description: "Coast" },
        { ...place, id: "2", published: false, description: "" },
      ]),
    ).toEqual({ total: 2, published: 1, unpublished: 1, incomplete: 1 });
  });

  it("reports a failed email only while its latest attempt is a failure", () => {
    const failed = failedNotificationIds([
      { message_id: "a", status: "sent", created_at: "2026-12-02T00:00:00Z" },
      { message_id: "a", status: "failed", created_at: "2026-12-01T00:00:00Z" },
      { message_id: "b", status: "pending", created_at: "2026-12-01T00:00:00Z" },
      { message_id: "b", status: "failed", created_at: "2026-12-02T00:00:00Z" },
    ]);
    expect([...failed]).toEqual(["b"]);
  });
});
