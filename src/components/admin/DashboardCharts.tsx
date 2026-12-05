type Point = { month: string; received: number; handled: number };

const W = 760;
const H = 300;
const PAD = { left: 40, right: 16, top: 16, bottom: 34 };

function smoothPath(points: { x: number; y: number }[]) {
  return points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1]!;
      const mid = (prev.x + p.x) / 2;
      return `C ${mid} ${prev.y}, ${mid} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(" ");
}

export function MonthlyLineChart({ data }: { data: Point[] }) {
  const peak = Math.max(0, ...data.map((d) => Math.max(d.received, d.handled)));
  const max = Math.max(4, Math.ceil(peak / 4) * 4);
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length > 1 ? (i / (data.length - 1)) * innerW : 0);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((t) => (max / 4) * t);
  const series = [
    { key: "received" as const, label: "Enquiries", stroke: "stroke-chart-blue" },
    { key: "handled" as const, label: "Handled", stroke: "stroke-chart-green" },
  ];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label="Enquiries received and handled per month"
    >
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(t)}
            y2={y(t)}
            className="stroke-border"
            strokeWidth={1}
          />
          <text
            x={PAD.left - 10}
            y={y(t) + 4}
            textAnchor="end"
            className="fill-muted-foreground text-[12px]"
          >
            {t}
          </text>
        </g>
      ))}
      {data.map((d, i) => (
        <text
          key={d.month}
          x={x(i)}
          y={H - 10}
          textAnchor="middle"
          className="fill-muted-foreground text-[12px]"
        >
          {d.month}
        </text>
      ))}
      {series.map((s) => {
        const pts = data.map((d, i) => ({ x: x(i), y: y(d[s.key]) }));
        return (
          <g key={s.key} className={s.stroke}>
            <path d={smoothPath(pts)} fill="none" strokeWidth={2} strokeLinecap="round" />
            {pts.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={3.5} strokeWidth={2} className="fill-background">
                <title>{`${data[i]!.month}: ${data[i]![s.key]} ${s.label.toLowerCase()}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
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
      className="mx-auto size-40"
      role="img"
      aria-label={`Enquiries by status: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`}
    >
      <circle cx={80} cy={80} r={r} fill="none" strokeWidth={20} className="stroke-muted" />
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
              strokeWidth={20}
              className={s.stroke}
              strokeDasharray={`${Math.max(0, len - gap)} ${c}`}
              strokeDashoffset={-offset}
            />
          );
          offset += len;
          return el;
        })}
      </g>
      <text x={80} y={78} textAnchor="middle" className="fill-foreground text-[26px] font-semibold">
        {total}
      </text>
      <text x={80} y={96} textAnchor="middle" className="fill-muted-foreground text-[11px]">
        this year
      </text>
    </svg>
  );
}
