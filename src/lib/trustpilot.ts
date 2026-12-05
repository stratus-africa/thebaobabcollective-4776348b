import { z } from "zod";

/** Trustpilot badge settings. A blank link keeps the badge hidden on the site. */
export const TrustpilotSchema = z.object({
  trustpilot_url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https:\/\/[^\s/]+\.[^\s]+$/i.test(v), {
      message: "Enter the full link, starting with https://",
    }),
  trustpilot_score: z
    .string()
    .trim()
    .refine((v) => /^\d(\.\d)?$/.test(v) && Number(v) >= 1 && Number(v) <= 5, {
      message: "Score must be between 1 and 5, for example 4.9",
    }),
  trustpilot_label: z.string().trim().min(1, "Add a rating word, for example Excellent").max(40),
  trustpilot_reviews: z
    .string()
    .trim()
    .regex(/^[\d.,+kK ]{0,12}$/, "Enter just the number of reviews, for example 128"),
});

export type TrustpilotSettings = z.infer<typeof TrustpilotSchema>;

const DRAFT = "__draft";

/** Writes the Trustpilot fields into the live footer content and any unpublished footer draft. */
export function applyTrustpilot(
  row: Record<string, any> | null,
  settings: TrustpilotSettings,
): Record<string, any> {
  const next: Record<string, any> = { ...(row ?? {}), ...settings };
  const draft = next[DRAFT];
  if (draft != null && typeof draft === "object" && !Array.isArray(draft)) {
    next[DRAFT] = { ...(draft as Record<string, unknown>), ...settings };
  }
  return next;
}
