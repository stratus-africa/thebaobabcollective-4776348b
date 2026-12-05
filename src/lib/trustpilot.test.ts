import { describe, expect, it } from "vitest";
import { TrustpilotSchema, applyTrustpilot } from "@/lib/trustpilot";

const valid = {
  trustpilot_url: "https://www.trustpilot.com/review/thebaobabcollective.co.uk",
  trustpilot_score: "4.9",
  trustpilot_label: "Excellent",
  trustpilot_reviews: "128",
};

describe("Trustpilot settings", () => {
  it("accepts a blank link so the badge can stay hidden", () => {
    expect(TrustpilotSchema.safeParse({ ...valid, trustpilot_url: "" }).success).toBe(true);
  });

  it("rejects a link that does not start with https://", () => {
    expect(TrustpilotSchema.safeParse({ ...valid, trustpilot_url: "trustpilot.com/x" }).success).toBe(false);
  });

  it("rejects a score outside 1 to 5", () => {
    expect(TrustpilotSchema.safeParse({ ...valid, trustpilot_score: "6" }).success).toBe(false);
    expect(TrustpilotSchema.safeParse({ ...valid, trustpilot_score: "4.9" }).success).toBe(true);
  });

  it("rejects a review count that is not a number", () => {
    expect(
      TrustpilotSchema.safeParse({ ...valid, trustpilot_reviews: "https://www.trustpilot.com/" }).success,
    ).toBe(false);
    expect(TrustpilotSchema.safeParse({ ...valid, trustpilot_reviews: "" }).success).toBe(true);
    expect(TrustpilotSchema.safeParse({ ...valid, trustpilot_reviews: "1,204" }).success).toBe(true);
  });

  it("updates the live footer and an unpublished footer draft, leaving other fields alone", () => {
    const row = { copyright: "live", trustpilot_url: "", __draft: { copyright: "draft", trustpilot_url: "" } };
    const next = applyTrustpilot(row, valid);
    expect(next["trustpilot_url"]).toBe(valid.trustpilot_url);
    expect(next["copyright"]).toBe("live");
    expect(next["__draft"]).toEqual({ copyright: "draft", ...valid });
  });

  it("does not create a draft when none exists", () => {
    expect("__draft" in applyTrustpilot({ copyright: "live" }, valid)).toBe(false);
  });
});
