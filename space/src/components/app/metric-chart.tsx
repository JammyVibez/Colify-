"use client";

import * as React from "react";
import type { MetricSeries } from "@/lib/types";
import { cn, formatMetric } from "@/lib/utils";

function buildPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  return points
    .map((point, index) => {
      if (index === 0) return `M ${point.x} ${point.y}`;
      const prev = points[index - 1];
      const cx = (prev.x + point.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${point.y}, ${point.x} ${point.y}`;
    })
    .join(" ");
}

export function MetricChart({
  title,
  series,
  color = "#a78bfa",
  height = 132,
  icon,
  className,
}: {
  title: string;
  series?: MetricSeries;
  color?: string;
  height?: number;
  icon?: React.ReactNode;
  className?: string;
}) {
  const id = React.useId().replace(/:/g, "");
  const points = series?.points ?? [];
  const values = points.map((point) => point[1]);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const span = max - min || 1;
  const width = 320;
  const padding = 6;
  const coords = points.map((point, index) => ({
    x: points.length === 1 ? width / 2 : (index / (points.length - 1)) * width,
    y: height - padding - ((point[1] - min) / span) * (height - padding * 2),
  }));
  const line = buildPath(coords);
  const area = coords.length
    ? `${line} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`
    : "";

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border bg-card p-4 transition-colors hover:border-border/80",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {icon ? <span className="text-muted-foreground">{icon}</span> : null}
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {title}
            </p>
            <p className="mt-1 text-[22px] font-semibold leading-none tracking-tight tabular-nums">
              {formatMetric(series?.current, series?.unit)}
            </p>
          </div>
        </div>
        <span className="rounded-md border border-border bg-surface-1 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground">
          {series?.unit || "live"}
        </span>
      </div>

      <div className="relative mt-3" style={{ height }}>
        {coords.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border/70">
            <p className="text-[11.5px] text-muted-foreground">Waiting for data</p>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            role="img"
            aria-label={`${title} chart`}
          >
            <defs>
              <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`line-${id}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={color} stopOpacity="0.55" />
                <stop offset="100%" stopColor={color} stopOpacity="1" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((lineY) => (
              <line
                key={lineY}
                x1="0"
                x2={width}
                y1={height * lineY}
                y2={height * lineY}
                stroke="currentColor"
                className="text-border/40"
                strokeDasharray="2 6"
                strokeWidth="1"
              />
            ))}
            <path d={area} fill={`url(#fill-${id})`} />
            <path
              d={line}
              fill="none"
              stroke={`url(#line-${id})`}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {coords.length > 0 ? (
              <circle
                cx={coords[coords.length - 1].x}
                cy={coords[coords.length - 1].y}
                r="3"
                fill={color}
                stroke="var(--card)"
                strokeWidth="2"
              />
            ) : null}
          </svg>
        )}
      </div>

      <div className="mt-1 flex items-center justify-between font-mono text-[9.5px] text-muted-foreground/70">
        <span>{points.length ? new Date(points[0][0]).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : "—"}</span>
        <span>
          {points.length
            ? new Date(points[points.length - 1][0]).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
            : "—"}
        </span>
      </div>
    </div>
  );
}

export function MetricStat({
  label,
  value,
  unit,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  tone?: "default" | "good" | "warn" | "bad";
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-1 p-3">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-1 text-lg font-semibold tabular-nums tracking-tight",
          tone === "good" && "text-emerald-400",
          tone === "warn" && "text-amber-400",
          tone === "bad" && "text-rose-400",
        )}
      >
        {value}
        {unit ? <span className="ml-1 text-[11px] font-normal text-muted-foreground">{unit}</span> : null}
      </p>
      {hint ? <p className="mt-0.5 text-[10.5px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
