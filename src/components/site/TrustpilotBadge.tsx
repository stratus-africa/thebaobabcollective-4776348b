import { Star } from "lucide-react";

export type TrustpilotInfo = { url?: string; score?: string; label?: string; reviews?: string };

export function TrustpilotLogo({ url, score, reviews }: TrustpilotInfo) {
  if (!url) return null;
  const rating = Number(score);
  const hasRating = score?.trim() && Number.isFinite(rating) && rating >= 0 && rating <= 5;
  const reviewCount = reviews?.trim();
  const hasReviews = reviewCount && /^\d[\d,]*$/.test(reviewCount);
  const details = [hasRating ? `${rating.toFixed(1)} out of 5` : "", hasReviews ? `${reviewCount} reviews` : ""].filter(Boolean).join(" · ");
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Trustpilot${details ? ` · ${details}` : ""} (opens in new tab)`}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-sm py-1 font-sans tracking-normal normal-case leading-none transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
    >
      <span className="inline-flex items-center gap-1 text-[13px] font-semibold sm:text-base">
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-trustpilot sm:h-5 sm:w-5" aria-hidden="true">
          <path fill="currentColor" d="M12 0 14.83 8.71H24l-7.42 5.39L19.42 22.81 12 17.42l-7.42 5.39 2.84-8.71L0 8.71h9.17Z" />
        </svg>
        <span>Trustpilot</span>
      </span>
      <span className="inline-flex flex-col gap-1">
        {hasRating ? (
        <span className="inline-flex items-center" aria-hidden="true">
          <span className="flex gap-0.5">
            {Array.from({ length: 5 }, (_, i) => (
              <span key={i} className={`grid h-3.5 w-3.5 place-items-center ${i < Math.round(rating) ? "bg-trustpilot" : "bg-current/20"}`}>
                <Star className="h-2.5 w-2.5 fill-cream text-cream" />
              </span>
            ))}
          </span>
        </span>
      ) : null}
        {hasRating || hasReviews ? (
          <span className="whitespace-nowrap text-[9px] font-medium leading-tight">
            {hasRating ? `${rating.toFixed(1)}/5` : ""}{hasRating && hasReviews ? " · " : ""}{hasReviews ? `${reviewCount} reviews` : ""}
          </span>
        ) : null}
      </span>
    </a>
  );
}

export function TrustpilotBadge({ info, className = "" }: { info: TrustpilotInfo; className?: string }) {
  if (!info.url) return null;
  const score = Number(info.score) || 5;
  return (
    <a
      href={info.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Rated ${info.label || "Excellent"} on Trustpilot (opens in new tab)`}
      className={`inline-flex flex-wrap items-center gap-2 rounded-md px-3 py-2 border border-foreground/15 bg-background/60 hover:border-gold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold ${className}`}
    >
      <span className="font-serif text-sm font-medium text-foreground">{info.label || "Excellent"}</span>
      <span className="flex gap-0.5" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className={`grid place-items-center h-5 w-5 ${i < Math.round(score) ? "bg-trustpilot" : "bg-foreground/20"}`}>
            <Star className="h-3 w-3 fill-cream text-cream" />
          </span>
        ))}
      </span>
      <span className="text-xs text-foreground/70">
        {score.toFixed(1)}{info.reviews ? ` · ${info.reviews} reviews` : ""} on <strong className="text-foreground">Trustpilot</strong>
      </span>
    </a>
  );
}
