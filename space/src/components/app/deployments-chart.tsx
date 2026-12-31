"use client";

import * as React from "react";
import { motion } from "framer-motion";
import type { DeployActivityPoint } from "@/lib/types";

function smoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

export function DeploymentsChart({ data }: { data: DeployActivityPoint[] }) {
  const W = 760;
  const H = 230;
  const padX = 14;
  const padTop = 18;
  const padBottom = 30;
  const max = Math.max(4, ...data.map((d) => d.deploys));
  const innerW = W - padX * 2;
  const innerH = H - padTop - padBottom;

  const points = data.map((d, i) => ({
    x: padX + (i / Math.max(1, data.length - 1)) * innerW,
    y: padTop + innerH - (d.deploys / max) * innerH,
    ...d,
  }));

  const line = smoothPath(points);
  const area = `${line} L ${points[points.length - 1]?.x ?? padX} ${padTop + innerH} L ${points[0]?.x ?? padX} ${padTop + innerH} Z`;
  const totalDeploys = data.reduce((sum, d) => sum + d.deploys, 0);
  const totalFailed = data.reduce((sum, d) => sum + d.failed, 0);

  const [hover, setHover] = React.useState<number | null>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg || data.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const ratio = Math.min(1, Math.max(0, (relX - padX) / innerW));
    setHover(Math.round(ratio * (data.length - 1)));
  };

  const active = hover !== null ? points[hover] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold tracking-tight">Deployment activity</p>
          <p className="text-xs text-muted-foreground">Last {data.length} days</p>
        </div>
        <div className="flex items-center gap-4 text-[11.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-zinc-400" />
            {totalDeploys} deploys
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-foreground/40" />
            {totalFailed} failed
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-[230px] w-full touch-none overflow-visible text-foreground"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label="Deployment activity chart"
        >
          <defs>
            <linearGradient id="deploy-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.3" />
              <stop offset="55%" stopColor="currentColor" stopOpacity="0.08" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="deploy-line" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.45" />
              <stop offset="55%" stopColor="currentColor" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.55" />
            </linearGradient>
          </defs>

          {/* Horizontal grid */}
          {[0, 0.33, 0.66, 1].map((t) => {
            const y = padTop + innerH * t;
            return (
              <g key={t}>
                <line x1={padX} x2={W - padX} y1={y} y2={y} stroke="currentColor" strokeOpacity="0.07" strokeDasharray="3 6" />
                <text
                  x={W - padX}
                  y={y - 5}
                  textAnchor="end"
                  className="fill-current text-[9px]"
                  fillOpacity="0.35"
                >
                  {Math.round(max * (1 - t))}
                </text>
              </g>
            );
          })}

          <motion.path
            d={area}
            fill="url(#deploy-area)"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.2 }}
          />
          <motion.path
            d={line}
            fill="none"
            stroke="url(#deploy-line)"
            strokeWidth="2.4"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* X labels */}
          {points.map((p, i) =>
            i % 5 === 0 || i === points.length - 1 ? (
              <text
                key={p.day}
                x={p.x}
                y={H - 8}
                textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
                className="fill-current text-[9.5px]"
                fillOpacity="0.4"
              >
                {p.day}
              </text>
            ) : null,
          )}

          {active && (
            <g>
              <line
                x1={active.x}
                x2={active.x}
                y1={padTop}
                y2={padTop + innerH}
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeDasharray="3 4"
              />
              <circle cx={active.x} cy={active.y} r="9" fill="currentColor" fillOpacity="0.16" />
              <circle cx={active.x} cy={active.y} r="4" fill="currentColor" stroke="var(--background)" strokeWidth="1.5" />
            </g>
          )}
        </svg>

        {active && (
          <div
            className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-xl"
            style={{
              left: `${(active.x / W) * 100}%`,
              transform: `translateX(${active.x / W > 0.78 ? "-105%" : active.x / W < 0.16 ? "0%" : "-50%"})`,
            }}
          >
            <p className="font-mono text-[10px] text-muted-foreground">{active.day}</p>
            <p className="mt-0.5 font-semibold">{active.deploys} deploys</p>
            <p className="text-[11px] text-muted-foreground">{active.failed} failed</p>
          </div>
        )}
      </div>
    </div>
  );
}
