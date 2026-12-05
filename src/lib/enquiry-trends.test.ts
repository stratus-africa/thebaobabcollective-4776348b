import { describe, expect, it } from "vitest";
import { summarizeEnquiries } from "./enquiry-trends";

describe("summarizeEnquiries", () => {
  it("counts enquiries per month and per status, keeping spam out of the monthly chart", () => {
    const result = summarizeEnquiries(
      [
        { created_at: "2026-08-17T10:21:04Z", status: "new" },
        { created_at: "2026-08-20T09:00:00Z", status: "handled" },
        { created_at: "2026-11-11T20:00:08Z", status: "spam" },
        { created_at: "2025-11-11T20:00:08Z", status: "new" },
      ],
      2026,
    );
    expect(result.months).toHaveLength(12);
    expect(result.months[7]).toEqual({ month: "Aug", received: 2, handled: 1 });
    expect(result.months[10]).toEqual({ month: "Nov", received: 0, handled: 0 });
    expect(result.status).toEqual({ new: 1, handled: 1, spam: 1 });
  });
});
