// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createPreviewToken, isPreviewTokenValid } from "./preview-link.server";

describe("draft preview links", () => {
  it("opens only the item it was made for, and only for an hour", () => {
    vi.stubEnv("PREVIEW_LINK_SECRET", "test-only");
    const now = 1_000_000;
    const token = createPreviewToken("lodges", "angama", now);
    expect(isPreviewTokenValid(token, "lodges", "angama", now + 59 * 60_000)).toBe(true);
    expect(isPreviewTokenValid(token, "lodges", "angama", now + 61 * 60_000)).toBe(false);
    expect(isPreviewTokenValid(token, "lodges", "other", now)).toBe(false);
    expect(isPreviewTokenValid(token, "destinations", "angama", now)).toBe(false);
    expect(isPreviewTokenValid(`${now * 9}.${token.split(".")[1]}`, "lodges", "angama", now)).toBe(
      false,
    );
    expect(isPreviewTokenValid("", "lodges", "angama", now)).toBe(false);
    vi.unstubAllEnvs();
  });
});
