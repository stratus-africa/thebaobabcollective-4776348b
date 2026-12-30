import { describe, expect, it } from "vitest";
import { percentChange, resolvePeriod, summarizeEnquiries } from "./enquiry-trends";

const TZ = "Africa/Nairobi";

describe("resolvePeriod", () => {
  it("compares each filter with the equivalent previous period", () => {
    expect(resolvePeriod("today", "2026-12-30")).toEqual({
      from: "2026-12-30",
      to: "2026-12-30",
      prevFrom: "2026-12-29",
      prevTo: "2026-12-29",
    });
    expect(resolvePeriod("7d", "2026-12-30")).toEqual({
      from: "2026-12-24",
      to: "2026-12-30",
      prevFrom: "2026-12-17",
      prevTo: "2026-12-23",
    });
    expect(resolvePeriod("30d", "2026-12-30").from).toBe("2026-12-01");
    expect(resolvePeriod("90d", "2026-12-30").from).toBe("2026-10-02");
    expect(resolvePeriod("year", "2028-02-29")).toEqual({
      from: "2028-01-01",
      to: "2028-02-29",
      prevFrom: "2027-01-01",
      prevTo: "2027-02-28",
    });
  });

  it("accepts a custom range in either order", () => {
    expect(resolvePeriod("custom", "2026-12-30", "2026-08-20", "2026-08-11")).toEqual({
      from: "2026-08-11",
      to: "2026-08-20",
      prevFrom: "2026-08-01",
      prevTo: "2026-08-10",
    });
  });
});

describe("summarizeEnquiries", () => {
  it("counts by local day, separates handled dates and keeps spam out of the totals", () => {
    const period = resolvePeriod("7d", "2026-12-30");
    const report = summarizeEnquiries(
      [
        // 22:30 UTC on the 23rd is already the 24th in Nairobi.
        { created_at: "2026-12-23T22:30:00Z", status: "new", handled_at: null },
        {
          created_at: "2026-12-20T09:00:00Z",
          status: "handled",
          handled_at: "2026-12-29T09:00:00Z",
        },
        { created_at: "2026-12-28T09:00:00Z", status: "spam", handled_at: null },
      ],
      period,
      TZ,
    );
    expect(report.points).toHaveLength(7);
    expect(report.points[0]).toMatchObject({ label: "24 Dec", received: 1, handled: 0 });
    expect(report.points[5]).toMatchObject({ label: "29 Dec", received: 0, handled: 1 });
    expect(report).toMatchObject({ received: 1, handled: 1 });
    expect(report.previous).toEqual({ received: 1, handled: 0 });
    expect(report.status).toMatchObject({ new: 1, handled: 0, spam: 1 });
  });

  it("counts every step after New as handled and reports each status separately", () => {
    const answered = { created_at: "2026-12-28T09:00:00Z", handled_at: "2026-12-28T12:00:00Z" };
    const report = summarizeEnquiries(
      [
        { ...answered, status: "contacted" },
        { ...answered, status: "confirmed" },
        { ...answered, status: "handled" },
      ],
      resolvePeriod("7d", "2026-12-30"),
      TZ,
    );
    expect(report.handled).toBe(3);
    expect(report.status).toMatchObject({ contacted: 1, confirmed: 1, handled: 1, new: 0 });
  });

  it("covers every day once when grouping into weeks and months", () => {
    const rows = [{ created_at: "2026-10-31T10:00:00Z", status: "new", handled_at: null }];
    for (const range of ["90d", "year"] as const) {
      const report = summarizeEnquiries(rows, resolvePeriod(range, "2026-12-30"), TZ);
      expect(report.points.reduce((sum, p) => sum + p.received, 0)).toBe(1);
    }
    expect(summarizeEnquiries(rows, resolvePeriod("year", "2026-12-30"), TZ).points).toHaveLength(
      12,
    );
  });
});

describe("percentChange", () => {
  it("returns no percentage when there is nothing to compare with", () => {
    expect(percentChange(3, 2)).toBe(50);
    expect(percentChange(0, 4)).toBe(-100);
    expect(percentChange(3, 0)).toBeNull();
  });
});
