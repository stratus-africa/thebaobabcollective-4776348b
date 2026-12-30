import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Plus, Sparkles, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const clean = (items: string[]) => items.map((item) => item.trim()).filter(Boolean);

/** Separate editable rows; empty rows remain local and never alter the saved list. */
export function AdventureListField({
  label,
  value,
  onChange,
  tone,
  placeholder,
}: {
  label: string;
  value: string[];
  onChange: (items: string[]) => void;
  tone: "highlights" | "included" | "excluded";
  placeholder: string;
}) {
  const [rows, setRows] = useState(value);
  const shown = JSON.stringify(clean(rows)) === JSON.stringify(value) ? rows : value;
  const Icon = tone === "highlights" ? Sparkles : tone === "included" ? Check : X;
  const update = (next: string[]) => {
    setRows(next);
    onChange(clean(next));
  };
  const move = (index: number, offset: number) => {
    const next = [...shown];
    const item = next[index];
    const other = next[index + offset];
    if (item === undefined || other === undefined) return;
    next[index] = other;
    next[index + offset] = item;
    update(next);
  };

  return (
    <section aria-label={label} className="min-w-0 overflow-hidden rounded-lg border bg-background">
      <div className="flex items-center gap-3 border-b bg-muted/40 px-4 py-3">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-md ${tone === "excluded" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <h3 className="flex-1 text-sm font-semibold">{label}</h3>
        <span className="rounded-md border bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
          {value.length} {value.length === 1 ? "item" : "items"}
        </span>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {tone === "highlights"
            ? "The moments that make this adventure special."
            : tone === "included"
              ? "What travellers receive as part of the package."
              : "Extra costs travellers should plan for."}
        </p>
        {shown.length === 0 && (
          <p className="rounded-md border border-dashed px-3 py-5 text-center text-sm text-muted-foreground">
            No items yet. Add your first item below.
          </p>
        )}
        {shown.map((item, index) => (
          <div key={index} className="space-y-2 rounded-md border bg-muted/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`${tone}-item-${index}`}
                className="text-xs font-medium text-muted-foreground"
              >
                Item {index + 1}
              </label>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  disabled={index === 0}
                  aria-label={`Move ${label} item ${index + 1} up`}
                  onClick={() => move(index, -1)}
                >
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  disabled={index === shown.length - 1}
                  aria-label={`Move ${label} item ${index + 1} down`}
                  onClick={() => move(index, 1)}
                >
                  <ArrowDown className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${label} item ${index + 1}`}
                  onClick={() => update(shown.filter((_, i) => i !== index))}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </div>
            <Textarea
              id={`${tone}-item-${index}`}
              aria-label={`${label} item ${index + 1}`}
              value={item}
              rows={2}
              className="min-h-16 resize-y bg-background text-sm"
              placeholder={placeholder}
              onChange={(e) => update(shown.map((v, i) => (i === index ? e.target.value : v)))}
            />
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          className="w-full border-dashed"
          onClick={() => update([...shown, ""])}
        >
          <Plus className="size-4" />
          Add {label.toLowerCase()} item
        </Button>
      </div>
    </section>
  );
}
