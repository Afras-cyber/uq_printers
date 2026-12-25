"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { axisTicks, tickLabel } from "../scale";

export type ChartPoint = {
  /** Axis label, shown for a few columns only. */
  label: string;
  /** Full name of the period, for the readout. */
  title: string;
  /** One value per series, bottom of the stack first, with its text form. */
  values: { value: number; text: string }[];
};
export type ColumnChartProps = {
  /** What is plotted, for screen readers. */
  name: string;
  unit?: string;
  series: string[];
  points: ChartPoint[];
};

// Fixed per series, so a colour always means the same thing.
const FILLS = ["bg-chart-1", "bg-chart-2"];
const MAX_LABELS = 6;

/**
 * Stacked columns on one axis. The plot is one tab stop: arrow keys move through the columns
 * as the pointer does, and the readout is the slider's spoken value. Every number is also in
 * the table under the chart.
 */
export default function ColumnChart({ name, unit, series, points }: ColumnChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const totals = points.map((point) => point.values.reduce((sum, v) => sum + v.value, 0));
  const ticks = axisTicks(Math.max(...totals));
  const top = ticks[ticks.length - 1]!;
  const last = points.length - 1;
  const every = Math.ceil(points.length / MAX_LABELS);
  const shown = active === null ? null : points[active];
  const readout = (point: ChartPoint) =>
    `${point.title}: ${point.values.map((v, i) => `${series[i]} ${v.text}`).join(", ")}`;

  const onPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * points.length);
    setActive(Math.min(last, Math.max(0, index)));
  };
  const onKey = (event: KeyboardEvent) => {
    const from = active ?? last;
    const next = {
      ArrowLeft: from - 1,
      ArrowDown: from - 1,
      ArrowRight: from + 1,
      ArrowUp: from + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(last, Math.max(0, next)));
  };
  // 0 % at the first column, 100 % at the last: the readout never leaves the plot.
  const at = active === null ? 0 : ((active + 0.5) / points.length) * 100;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-small text-text-secondary">
        {unit && <span>{unit}</span>}
        {series.length > 1 &&
          series.map((label, i) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className={cn("size-3 rounded-sm", FILLS[i])} />
              {label}
            </span>
          ))}
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 pt-14">
        <div
          aria-hidden="true"
          className="flex h-44 flex-col-reverse justify-between text-right text-small tabular-nums text-text-secondary"
        >
          {ticks.map((tick) => (
            <span key={tick} className="flex h-0 items-center justify-end">
              {tickLabel(tick, top)}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={active ?? last}
          aria-valuetext={readout(points[active ?? last]!)}
          className="relative h-44 touch-pan-y"
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
          onFocus={(event) =>
            event.currentTarget.matches(":focus-visible") && setActive((now) => now ?? last)
          }
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
            {ticks.map((tick) => (
              <span key={tick} className="h-px bg-border" />
            ))}
          </div>
          <div aria-hidden="true" className="absolute inset-0 flex">
            {points.map((point, index) => (
              <span
                key={point.title}
                className={cn(
                  "flex h-full min-w-0 flex-1 flex-col-reverse items-center gap-0.5 px-px",
                  index === active && "bg-surface-alt/60",
                )}
              >
                {point.values.map((v, i) =>
                  v.value > 0 ? (
                    <span
                      key={series[i]}
                      style={{ height: `${(v.value / top) * 100}%` }}
                      className={cn(
                        "min-h-0.5 w-full max-w-6 shrink",
                        FILLS[i],
                        point.values.slice(i + 1).every((above) => above.value === 0) &&
                          "rounded-t-sm",
                      )}
                    />
                  ) : null,
                )}
              </span>
            ))}
          </div>
          {shown && (
            <div
              aria-hidden="true"
              data-testid="chart-readout"
              style={{ left: `${at}%`, transform: `translateX(-${at}%)` }}
              className="pointer-events-none absolute bottom-full mb-1 flex w-max max-w-full flex-col rounded-lg border border-border bg-surface px-3 py-1.5 text-small shadow-elevated"
            >
              <span className="text-text-secondary">{shown.title}</span>
              <span className="flex flex-wrap gap-x-3">
                {shown.values.map((v, i) => (
                  <span key={series[i]} className="inline-flex items-center gap-1.5">
                    {series.length > 1 && <span className={cn("h-0.5 w-3", FILLS[i])} />}
                    <span className="font-medium text-text-primary">{v.text}</span>
                    <span className="text-text-secondary">{series[i]}</span>
                  </span>
                ))}
              </span>
            </div>
          )}
        </div>
        <div aria-hidden="true" className="col-start-2 flex h-6 pt-1">
          {points.map((point, index) => (
            <span
              key={point.title}
              className="flex min-w-0 flex-1 justify-center text-small whitespace-nowrap text-text-secondary"
            >
              {index % every === 0 && <span>{point.label}</span>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
