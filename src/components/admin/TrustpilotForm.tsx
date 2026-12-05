import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { getPageDraft, saveTrustpilotSettings } from "@/lib/page-content.functions";
import { PAGE_DEFAULTS } from "@/lib/page-content.defaults";
import { TrustpilotSchema, type TrustpilotSettings } from "@/lib/trustpilot";

const FIELDS = [
  {
    name: "trustpilot_url",
    label: "Trustpilot page link",
    placeholder: "https://www.trustpilot.com/review/your-site",
    hint: "Leave blank to hide the badge on the website.",
  },
  { name: "trustpilot_score", label: "Score", placeholder: "4.9", hint: "Between 1 and 5." },
  { name: "trustpilot_label", label: "Rating word", placeholder: "Excellent", hint: "Shown before the stars." },
  { name: "trustpilot_reviews", label: "Number of reviews", placeholder: "128", hint: "Optional." },
] as const;

type FieldName = (typeof FIELDS)[number]["name"];

const DEFAULTS: TrustpilotSettings = {
  trustpilot_url: PAGE_DEFAULTS.footer.trustpilot_url,
  trustpilot_score: PAGE_DEFAULTS.footer.trustpilot_score,
  trustpilot_label: PAGE_DEFAULTS.footer.trustpilot_label,
  trustpilot_reviews: PAGE_DEFAULTS.footer.trustpilot_reviews,
};

export function TrustpilotForm() {
  const fetchFn = useServerFn(getPageDraft);
  const saveFn = useServerFn(saveTrustpilotSettings);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["page-draft", "footer"],
    queryFn: () => fetchFn({ data: { key: "footer" } }),
  });
  const [values, setValues] = useState<TrustpilotSettings>(DEFAULTS);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});

  useEffect(() => {
    if (!data) return;
    const saved = data.published;
    setValues({
      trustpilot_url: typeof saved["trustpilot_url"] === "string" ? saved["trustpilot_url"] : DEFAULTS.trustpilot_url,
      trustpilot_score:
        typeof saved["trustpilot_score"] === "string" ? saved["trustpilot_score"] : DEFAULTS.trustpilot_score,
      trustpilot_label:
        typeof saved["trustpilot_label"] === "string" ? saved["trustpilot_label"] : DEFAULTS.trustpilot_label,
      trustpilot_reviews:
        typeof saved["trustpilot_reviews"] === "string" ? saved["trustpilot_reviews"] : DEFAULTS.trustpilot_reviews,
    });
  }, [data]);

  const save = useMutation({
    mutationFn: (input: TrustpilotSettings) => saveFn({ data: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["page-draft", "footer"] });
      qc.invalidateQueries({ queryKey: ["page-content", "footer"] });
      qc.invalidateQueries({ queryKey: ["page-content-batch"] });
      toast.success("Trustpilot settings saved — live on the website");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save Trustpilot settings"),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = TrustpilotSchema.safeParse(values);
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as FieldName | undefined;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  const score = Number(values.trustpilot_score) || 0;
  const shown = values.trustpilot_url.trim() !== "";

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card className="rounded-lg shadow-none">
        <CardHeader className="border-b p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
              <Star className="size-4" />
            </span>
            <CardTitle className="text-lg font-semibold">Trustpilot</CardTitle>
          </div>
          <CardDescription className="mt-2 text-xs">
            The rating badge shown in the website footer and in the guest reviews section on the homepage.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 p-5 sm:grid-cols-2">
          {isLoading
            ? FIELDS.map((f) => <Skeleton key={f.name} className="h-16 w-full" />)
            : FIELDS.map((f) => (
                <div key={f.name} className={f.name === "trustpilot_url" ? "sm:col-span-2" : ""}>
                  <Label htmlFor={f.name}>{f.label}</Label>
                  <Input
                    id={f.name}
                    className="mt-1.5"
                    value={values[f.name]}
                    placeholder={f.placeholder}
                    aria-invalid={errors[f.name] ? true : undefined}
                    aria-describedby={`${f.name}-hint`}
                    onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                  />
                  <p
                    id={`${f.name}-hint`}
                    className={`mt-1.5 text-xs ${errors[f.name] ? "text-destructive" : "text-muted-foreground"}`}
                  >
                    {errors[f.name] ?? f.hint}
                  </p>
                </div>
              ))}
          <div className="rounded-md border bg-muted/40 p-4 sm:col-span-2">
            <p className="text-xs font-medium text-muted-foreground">Preview</p>
            {shown ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{values.trustpilot_label || "Excellent"}</span>
                <span className="flex gap-0.5" aria-hidden="true">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span
                      key={i}
                      className={`grid size-5 place-items-center rounded-xs ${i < Math.round(score) ? "bg-primary" : "bg-foreground/20"}`}
                    >
                      <Star className="size-3 fill-primary-foreground text-primary-foreground" />
                    </span>
                  ))}
                </span>
                <span className="text-xs text-muted-foreground">
                  {score ? score.toFixed(1) : "—"}
                  {values.trustpilot_reviews ? ` · ${values.trustpilot_reviews} reviews` : ""} on{" "}
                  <strong className="text-foreground">Trustpilot</strong>
                </span>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                The badge is hidden on the website until you add your Trustpilot page link.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      <div className="flex justify-end">
        <Button type="submit" disabled={save.isPending || isLoading}>
          {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
          Save Trustpilot settings
        </Button>
      </div>
    </form>
  );
}
