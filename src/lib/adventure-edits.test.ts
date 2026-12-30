import { describe, expect, it } from "vitest";
import { editAdventures, putAdventure } from "./adventure-edits";
import { normalizeAdventureSignatures, type AdventuresSignature } from "./adventures.functions";

const NOW = "2026-12-30T09:00:00.000Z";
const list = normalizeAdventureSignatures(
  ["Mara", "Coast", "Laikipia"].map((name) => ({ name, slug: "" }) as AdventuresSignature),
);
const slugs = (items: AdventuresSignature[]) => items.map((a) => a.slug);

describe("adventure changes", () => {
  it("changes only the selected adventures", () => {
    const next = editAdventures(
      list,
      { type: "status", slugs: ["mara", "coast"], status: "archived" },
      NOW,
    );
    expect(next.map((a) => a.status)).toEqual(["archived", "archived", "published"]);
    expect(next[2]).toBe(list[2]);
    expect(slugs(editAdventures(list, { type: "delete", slugs: ["coast"] }, NOW))).toEqual([
      "mara",
      "laikipia",
    ]);
  });

  it("moves an adventure to a new place without losing any", () => {
    expect(slugs(editAdventures(list, { type: "move", slug: "laikipia", to: 0 }, NOW))).toEqual([
      "laikipia",
      "mara",
      "coast",
    ]);
    expect(slugs(editAdventures(list, { type: "move", slug: "mara", to: 1 }, NOW))).toEqual([
      "coast",
      "mara",
      "laikipia",
    ]);
  });

  it("duplicates as an unpublished draft with its own address", () => {
    const next = editAdventures(list, { type: "duplicate", slug: "mara" }, NOW);
    expect(next[3]).toMatchObject({ slug: "mara-copy", status: "draft", featured: false });
  });

  it("never overwrites another adventure and never uses the blank editor's address", () => {
    const entry = (slug: string, name = "New trip") =>
      ({ ...list[0], slug, name }) as AdventuresSignature;
    expect(() => putAdventure(list, null, entry("coast"), NOW)).toThrow(/already uses/);
    expect(() => putAdventure(list, "mara", entry("coast"), NOW)).toThrow(/already uses/);
    expect(() => putAdventure(list, null, entry("new"), NOW)).toThrow(/already uses/);
    expect(putAdventure(list, null, entry("", "Mara"), NOW).slug).toBe("mara-2");
    expect(slugs(putAdventure(list, "coast", entry("lamu"), NOW).list)).toEqual([
      "mara",
      "lamu",
      "laikipia",
    ]);
  });
});
