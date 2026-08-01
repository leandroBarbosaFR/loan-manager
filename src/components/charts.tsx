import { formatMoney } from "@/lib/format";

/**
 * Single-series bar chart (magnitude over time). One sequential hue (the app's
 * accent), thin bars with 4px rounded data-ends anchored to the baseline, a 2px
 * gap between bars, and a value chip on hover. The title names the series, so no
 * legend is needed.
 */
export function BarChart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-44 flex-col">
      {/* Plot row: columns stretch to full height (default items-stretch); each
          column anchors its bar to the baseline. */}
      <div className="flex flex-1 gap-2">
        {data.map((d, i) => {
          const pct = d.value > 0 ? Math.max(3, (d.value / max) * 100) : 0;
          return (
            <div key={i} className="group relative flex flex-1 items-end">
              <div
                className="w-full rounded-t-[4px] bg-primary/85 transition-colors group-hover:bg-primary"
                style={{ height: `${pct}%` }}
              />
              <span
                style={{ bottom: `calc(${pct}% + 4px)` }}
                className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-background opacity-0 transition-opacity group-hover:opacity-100"
              >
                {formatMoney(d.value)}
              </span>
            </div>
          );
        })}
      </div>
      {/* Labels row, aligned 1:1 under the bars. */}
      <div className="mt-2 flex gap-2">
        {data.map((d, i) => (
          <span
            key={i}
            className="flex-1 text-center text-[10px] text-muted-foreground"
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  /** A CSS color, e.g. "rgb(var(--color-success))". */
  color: string;
}

/**
 * Status donut with a labelled legend. Every slice is named in the legend (not
 * color alone), which is required because the status hues include a red/green
 * pair that colorblind readers can't separate.
 */
export function DonutChart({
  segments,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerLabel?: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = 42;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="rgb(var(--color-muted))"
            strokeWidth="12"
          />
          {segments.map((s, i) => {
            const len = (s.value / total) * circ;
            const el = (
              <circle
                key={i}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="12"
                strokeDasharray={`${len} ${circ - len}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular-nums">
            {segments.reduce((s, x) => s + x.value, 0)}
          </span>
          {centerLabel ? (
            <span className="text-[10px] text-muted-foreground">
              {centerLabel}
            </span>
          ) : null}
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {segments.map((s, i) => (
          <li key={i} className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ background: s.color }}
              aria-hidden="true"
            />
            <span className="text-muted-foreground">{s.label}</span>
            <span className="ml-auto font-medium tabular-nums">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
