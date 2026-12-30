/** True when a saved text came from the formatted text editor. */
export const hasFormatting = (value: string | null | undefined) =>
  /<\/?[a-z][^>]*>|&(?:nbsp|amp|lt|gt|quot|#\d+);/i.test(value ?? "");

const ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
};

/** Readable text without formatting, for cards, search and search engine descriptions. */
export function plainText(value: string | null | undefined): string {
  if (!value) return "";
  if (!hasFormatting(value)) return value;
  return value
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(
      /&(nbsp|amp|lt|gt|quot|#39);/gi,
      (_, name: string) => ENTITIES[name.toLowerCase()] ?? "",
    )
    .replace(/\s+/g, " ")
    .trim();
}
