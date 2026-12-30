import { RichText } from "@/components/site/RichText";
import { hasFormatting } from "@/lib/plain-text";

/** Shows plain text as before, and text saved by the formatted editor with its formatting. */
export function FormattedText({ value, className }: { value?: string | null; className?: string }) {
  if (!hasFormatting(value)) return <p className={className}>{value}</p>;
  return <RichText html={value} className={className} />;
}
