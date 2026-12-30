import { useEffect, useRef, useState } from "react";
import type { TrendPoint } from "@/lib/enquiry-trends";

const H = 260;
const PAD = { left: 32, right: 12, top: 16, bottom: 32 };

const SERIES = [
  { key: "received", label: "Received", stroke: "stroke-chart-blue", dot: "bg-chart-blue" },
  { key: "handled", label: "Handled", stroke: "stroke-chart-green", dot: "bg-chart-green" },
] as const;

function smoothPath(points: { x: number; y: number }[]) {
  return points
    .map((p, i) => {
      const prev = points[i - 1];
      if (!prev) return `M ${p.x} ${p.y}`;
      const mid = (prev.x + p.x) / 2;
      return `C ${mid} ${prev.y}, ${mid} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");
}

/** Received and handled enquiries over time. Hover, tap or use the arrow keys to read each point. */
export function EnquiryLineChart({ data }: { data: TrendPoint[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => setActive(null), [data]);

  const peak = Math.max(0, ...data.map((d) => Math.max(d.received, d.handled)));
  const max = Math.max(4, Math.ceil(peak / 4) * 4);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const x = (i: number) => PAD.left + (data.length > 1 ? i * step : innerW / 2);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(innerW / 62))));
  const point = active === null ? undefined : data[active];

  const pick = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || !data.length) return;
    const index = step ? Math.round((clientX - rect.left - PAD.left) / step) : 0;
    setActive(Math.min(data.length - 1, Math.max(0, index)));
  };

  return (
    <div
      ref={box}
      role="group"
      tabIndex={0}
      aria-label="Enquiries received and handled over time. Use the arrow keys to read each point."
      className="relative h-[260px] w-full rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      onPointerMove={(e) => pick(e.clientX)}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const move = e.key === "ArrowRight" ? 1 : -1;
        setActive((i) =>
          i === null
            ? move === 1
              ? 0
              : data.length - 1
            : Math.min(data.length - 1, Math.max(0, i + move)),
        );
      }}
    >
      {width > 0 && (
        <svg width={width} height={H} aria-hidden="true" className="block">
          {[0, 1, 2, 3, 4].map((t) => {
            const value = (max / 4) * t;
            return (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(value)}
                  y2={y(value)}
                  className="stroke-border"
                />
                <text
                  x={PAD.left - 10}
                  y={y(value) + 4}
                  textAnchor="end"
                  className="fill-muted-foreground text-[12px]"
                >
                  {value}
                </text>
              </g>
            );
          })}
          {data.map((d, i) =>
            i % labelEvery === 0 ? (
              <text
                key={d.title}
                x={x(i)}
                y={H - 8}
                textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
                className="fill-muted-foreground text-[12px]"
              >
                {d.label}
              </text>
            ) : null,
          )}
          {active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={PAD.top}
              y2={PAD.top + innerH}
              className="stroke-muted-foreground/40"
              strokeDasharray="4 4"
            />
          )}
          {SERIES.map((s) => {
            const points = data.map((d, i) => ({ x: x(i), y: y(d[s.key]) }));
            return (
              <g key={s.key} className={s.stroke}>
                <path d={smoothPath(points)} fill="none" strokeWidth={2} strokeLinecap="round" />
                {points.map((p, i) =>
                  data.length <= 12 || i === active ? (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={p.y}
                      r={i === active ? 5 : 3.5}
                      strokeWidth={2}
                      className="fill-background"
                    />
                  ) : null,
                )}
              </g>
            );
          })}
        </svg>
      )}
      <div aria-live="polite">
        {point && active !== null && (
          <div
            data-testid="chart-tooltip"
            className="pointer-events-none absolute top-2 z-10 w-44 rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-md"
            style={{ left: Math.min(Math.max(0, x(active) - 88), Math.max(0, width - 176)) }}
          >
            <p className="font-medium">{point.title}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="mt-1.5 flex items-center gap-2">
                <span className={`size-2 rounded-full ${s.dot}`} />
                {s.label}
                <span className="ml-auto font-semibold tabular-nums">{point[s.key]}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export type DonutSlice = { label: string; value: number; stroke: string };

export function StatusDonut({ slices }: { slices: DonutSlice[] }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const r = 56;
  const c = 2 * Math.PI * r;
  const gap = slices.filter((s) => s.value > 0).length > 1 ? 6 : 0;
  let offset = 0;
  return (
    <svg
      viewBox="0 0 160 160"
      className="size-32 shrink-0"
      role="img"
      aria-label={`Enquiries by status: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`}
    >
      <circle cx={80} cy={80} r={r} fill="none" strokeWidth={18} className="stroke-muted" />
      <g transform="rotate(-90 80 80)">
        {slices.map((s) => {
          if (!total || !s.value) return null;
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.label}
              cx={80}
              cy={80}
              r={r}
              fill="none"
              strokeWidth={18}
              className={s.stroke}
              strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
              strokeDashoffset={-offset}
            />
          );
          offset += len;
          return el;
        })}
      </g>
      <text x={80} y={88} textAnchor="middle" className="fill-foreground text-[28px] font-semibold">
        {total}
      </text>
    </svg>
  );
}
