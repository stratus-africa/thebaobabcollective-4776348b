export type EnquiryRow = { created_at: string; status: string };

export type EnquiryTrends = {
  year: number;
  months: { month: string; received: number; handled: number }[];
  status: { new: number; handled: number; spam: number };
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Groups one calendar year of enquiries by month and by status. Spam is left out of the monthly counts. */
export function summarizeEnquiries(rows: EnquiryRow[], year: number): EnquiryTrends {
  const months = MONTHS.map((month) => ({ month, received: 0, handled: 0 }));
  const status = { new: 0, handled: 0, spam: 0 };
  for (const row of rows) {
    const date = new Date(row.created_at);
    if (Number.isNaN(date.getTime()) || date.getUTCFullYear() !== year) continue;
    if (row.status === "spam") {
      status.spam += 1;
      continue;
    }
    const bucket = months[date.getUTCMonth()];
    if (!bucket) continue;
    bucket.received += 1;
    if (row.status === "handled") {
      bucket.handled += 1;
      status.handled += 1;
    } else {
      status.new += 1;
    }
  }
  return { year, months, status };
}
