import { describe, expect, it } from "vitest";
import {
  anyColumnContains,
  followUpState,
  isHandled,
  readableReferral,
  summarizeCounts,
} from "./enquiry-workflow";

const row = (status: string, total: number, extra = {}) => ({
  status,
  total,
  archived: false,
  overdue: 0,
  upcoming: 0,
  ...extra,
});

describe("enquiry workflow", () => {
  it("treats a follow-up as overdue only after its day has passed", () => {
    expect(followUpState("2026-12-29", "2026-12-30")).toBe("overdue");
    expect(followUpState("2026-12-30", "2026-12-30")).toBe("today");
    expect(followUpState("2027-01-02", "2026-12-30")).toBe("upcoming");
  });

  it("counts historical handled records as handled, and new or spam as not", () => {
    expect(["handled", "contacted", "lost"].every(isHandled)).toBe(true);
    expect(["new", "spam"].some(isHandled)).toBe(false);
  });

  it("leaves archived enquiries out of the open work but keeps them in the totals", () => {
    const counts = summarizeCounts([
      row("new", 2),
      row("quoted", 1, { overdue: 1 }),
      row("lost", 1),
      row("confirmed", 1),
      row("confirmed", 3, { archived: true }),
      row("new", 1, { archived: true, overdue: 1 }),
    ]);
    expect(counts).toMatchObject({
      total: 9,
      allActive: 5,
      archived: 4,
      unresolved: 3,
      confirmed: 4,
      overdue: 1,
    });
    expect(counts.active).toMatchObject({ new: 2, confirmed: 1, contacted: 0 });
  });

  it("searches for typed punctuation literally", () => {
    expect(anyColumnContains(["name"], 'a,b"(50%')).toBe('name.ilike."%a,b\\"(50\\\\%%"');
  });

  it("never shows the stored network address as a referral", () => {
    expect(readableReferral("Instagram | ip=1.2.3.4")).toBe("Instagram");
    expect(readableReferral("ip=1.2.3.4")).toBeNull();
  });
});
