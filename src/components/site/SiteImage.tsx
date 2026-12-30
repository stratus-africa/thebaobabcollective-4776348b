import { useState, type ImgHTMLAttributes } from "react";

type SiteImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  /** CMS/source image. */
  src?: string | null;
  /** Local/static fallback, only eligible after sourceReady is true. */
  fallback?: string | null;
  /** Set false while the CMS source is still being resolved. */
  sourceReady?: boolean;
  /** Candidate widths used to build a srcSet for CMS media URLs. */
  responsiveWidths?: number[];
  /** Width used for the plain `src` of a CMS media URL (srcSet fallback). */
  baseWidth?: number;
};

function normalize(value?: string | null) {
  const normalized = typeof value === "string" ? value.trim() : "";
  return normalized || null;
}

const WIDTH_LADDER = [320, 640, 960, 1280, 1920];

const isCmsMedia = (src: string) => src.startsWith("/api/public/media/");

/**
 * Module-level caches shared by every SiteImage instance.
 *
 * Cache only deterministic srcSets, not failures: a temporary network failure
 * must not permanently hide a valid image across visitors or page reloads.
 */
const resolvedSources = new Map<string, string>();

function withWidth(src: string, width: number) {
  const url = new URL(src, "https://media.invalid");
  url.searchParams.set("w", String(width));
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * CMS media is served by /api/public/media/*, which can render resized WebP
 * derivatives via `?w=`. Build a srcSet for those URLs only — bundled assets
 * and remote URLs are left untouched.
 */
function buildMediaSrcSet(src: string, widths: number[]): string | undefined {
  if (!isCmsMedia(src)) return undefined;
  const key = `${src}|${widths.join(",")}`;
  const cached = resolvedSources.get(key);
  if (cached) return cached;
  const value = widths.map((w) => `${withWidth(src, w)} ${w}w`).join(", ");
  if (resolvedSources.size >= 200) resolvedSources.clear();
  resolvedSources.set(key, value);
  return value;
}

export function SiteImage({
  src,
  fallback,
  sourceReady = true,
  responsiveWidths = WIDTH_LADDER,
  baseWidth,
  srcSet,
  sizes,
  decoding = "async",
  loading = "lazy",
  fetchPriority,
  onError,
  ...props
}: SiteImageProps) {
  const source = normalize(src);
  const safeFallback = normalize(fallback);
  const [failure, setFailure] = useState<{ source: string | null; fallback: string | null; urls: string[] }>({ source, fallback: safeFallback, urls: [] });
  // Reset per image selection, including when the fallback changes.
  const failed = failure.source === source && failure.fallback === safeFallback ? failure.urls : [];

  // Never paint a static fallback while a CMS source is still loading.
  const displaySrc =
    source && !failed.includes(source)
      ? source
      : sourceReady && safeFallback && !failed.includes(safeFallback)
        ? safeFallback
        : null;

  if (!displaySrc) {
    return (
      <div
        aria-hidden="true"
        className={props.className}
        style={props.style}
      />
    );
  }

  const computedSrcSet = srcSet ?? buildMediaSrcSet(displaySrc, responsiveWidths);

  // For CMS media, point `src` at a sized derivative too — otherwise browsers
  // that ignore srcSet (or preload scanners) pull the full-size original.
  const resolvedSrc = isCmsMedia(displaySrc)
    ? withWidth(displaySrc, baseWidth ?? responsiveWidths[responsiveWidths.length - 1] ?? 1280)
    : displaySrc;

  return (
    <img
      {...props}
      src={resolvedSrc}
      srcSet={computedSrcSet}
      sizes={computedSrcSet ? (sizes ?? "100vw") : sizes}
      decoding={decoding}
      loading={fetchPriority === "high" ? "eager" : loading}
      fetchPriority={fetchPriority}
      onError={(event) => {
        setFailure({ source, fallback: safeFallback, urls: [...failed, displaySrc] });
        onError?.(event);
      }}
    />
  );
}
