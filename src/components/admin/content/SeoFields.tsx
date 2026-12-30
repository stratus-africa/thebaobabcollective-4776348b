import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Search engine texts. Left blank, the page writes its own. */
export function SeoFields({
  title,
  description,
  onTitle,
  onDescription,
}: {
  title: string;
  description: string;
  onTitle: (value: string) => void;
  onDescription: (value: string) => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Shown in Google results and shared links. Leave blank to use the name and description.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="seo-title">Search title</Label>
        <Input
          id="seo-title"
          maxLength={200}
          value={title}
          onChange={(e) => onTitle(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {title.length} characters. About 60 fit in Google.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="seo-description">Search description</Label>
        <Textarea
          id="seo-description"
          rows={3}
          maxLength={500}
          value={description}
          onChange={(e) => onDescription(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {description.length} characters. About 155 fit in Google.
        </p>
      </div>
    </div>
  );
}
