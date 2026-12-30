import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const toLines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** A list edited as one item per line. Keeps what is typed, spaces and blank lines included. */
export function LinesField({
  id,
  label,
  value,
  onChange,
  rows = 4,
  placeholder = "One per line",
}: {
  id: string;
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  rows?: number;
  placeholder?: string;
}) {
  const [text, setText] = useState(value.join("\n"));
  // Only a change from outside, such as loading another record, replaces the typed text.
  const shown = toLines(text).join("\n") === value.join("\n") ? text : value.join("\n");
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        rows={rows}
        value={shown}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          onChange(toLines(e.target.value));
        }}
      />
    </div>
  );
}
