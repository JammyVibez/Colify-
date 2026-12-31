"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  MemoryStick,
  Network,
  RefreshCw,
  Server,
} from "lucide-react";
import type { MetricSeries, VpsHealth, VpsResourceRow } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { resourceKindLabel, resourceState, statusLabel } from "@/lib/status";
import { cn, formatMetric, formatRelativeTime } from "@/lib/utils";

type Props = {
  health: VpsHealth | null;
  error?: string | null;
  onRefresh?: () => void;
  refreshing?: boolean;
};

type Tone = "healthy" | "watch" | "degraded" | "limited" | "offline";

function healthTone(health: VpsHealth): Tone {
  if (!health.server.reachable) return "offline";
  if (!health.server.metrics_enabled) return "limited";

  const cpu = health.metrics.cpu?.current ?? 0;
  const memory = health.metrics.memory?.current ?? 0;
  const disk = health.metrics.disk?.current ?? 0;
  const worst = Math.max(cpu, memory, disk);

  if (worst >= 90) return "degraded";
  if (worst >= 78) return "watch";
  return "healthy";
}

const toneCopy: Record<Tone, { label: string; className: string; dot: string }> = {
  healthy: {
    label: "Healthy",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
  },
  watch: {
    label: "Watch",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
  },
  degraded: {
    label: "Degraded",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
  },
  limited: {
    label: "Metrics off",
    className: "border-border bg-surface-1 text-muted-foreground",
    dot: "bg-zinc-400",
  },
  offline: {
    label: "Offline",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
  },
};

function Sparkline({
  series,
  color,
  className,
}: {
  series?: MetricSeries;
  color: string;
  className?: string;
}) {
  const points = series?.points ?? [];
  if (points.length < 2) {
    return <div className={cn("h-9 w-24 rounded-md bg-surface-2", className)} aria-hidden />;
  }

  const width = 120;
  const height = 38;
  const padding = 3;
  const values = points.map((point) => point[1]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = points.map((point, index) => {
    const x = padding + (index / (points.length - 1)) * (width - padding * 2);
    const y = height - padding - ((point[1] - min) / span) * (height - padding * 2);
    return [Number(x.toFixed(2)), Number(y.toFixed(2))];
  });
  const line = coords.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const area = `${line} L${coords[coords.length - 1][0]},${height} L${coords[0][0]},${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("h-9 w-24 overflow-visible", className)}
      aria-hidden
    >
      <path d={area} fill={color} opacity="0.12" />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function MetricTile({
  label,
  icon,
  series,
  color,
  value,
  hint,
  percent,
}: {
  label: string;
  icon: React.ReactNode;
  series?: MetricSeries;
  color: string;
  value: string;
  hint: string;
  percent?: number | null;
}) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      className="group relative overflow-hidden rounded-2xl border border-border/80 bg-surface-1/60 p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
          <span
            className="flex size-6 items-center justify-center rounded-lg border border-border/70 bg-background/40"
            style={{ color }}
          >
            {icon}
          </span>
          {label}
        </span>
        <Sparkline series={series} color={color} className="opacity-80 transition-opacity group-hover:opacity-100" />
      </div>
      <p className="mt-2 text-[24px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{value}</p>
      <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>
      {typeof percent === "number" && (
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full transition-[width] duration-700 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color }}
          />
        </div>
      )}
    </motion.div>
  );
}

function CountTile({
  icon,
  label,
  value,
  hint,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-xl border border-border/70 bg-background/30 px-3 py-2.5 transition-colors hover:border-foreground/20 hover:bg-surface-1"
    >
      <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="mt-1 flex items-baseline gap-1.5">
        <span className="text-[18px] font-semibold tabular-nums">{value}</span>
        <span className="truncate text-[10.5px] text-muted-foreground">{hint}</span>
      </span>
    </Link>
  );
}

function resourceHref(resource: VpsResourceRow): string {
  const type = resource.type.toLowerCase();
  if (type === "application") return `/applications/${resource.uuid}`;
  if (type === "service") return `/services/${resource.uuid}`;
  return `/databases/${resource.uuid}`;
}

export function VpsHealthPanel({ health, error, onRefresh, refreshing }: Props) {
  React.useEffect(() => {
    if (!onRefresh) return;
    const timer = window.setInterval(onRefresh, 60_000);
    return () => window.clearInterval(timer);
  }, [onRefresh]);

  if (!health) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-card/60 p-6 text-sm text-muted-foreground">
        {error || "VPS health is unavailable right now."}
      </div>
    );
  }

  const tone = healthTone(health);
  const copy = toneCopy[tone];
  const cpu = health.metrics.cpu;
  const memory = health.metrics.memory;
  const disk = health.metrics.disk;
  const load = health.metrics.load;
  const networkRx = health.metrics.network_rx;
  const networkTx = health.metrics.network_tx;

  const metricTiles = [
    {
      label: "CPU",
      icon: <Cpu className="size-3.5" />,
      series: cpu,
      color: "#8b5cf6",
      value: formatMetric(cpu?.current, "%"),
      hint: `${health.server.metrics_enabled ? "60m live window" : "Metrics disabled"}`,
      percent: cpu?.current ?? null,
    },
    {
      label: "Memory",
      icon: <MemoryStick className="size-3.5" />,
      series: memory,
      color: "#10b981",
      value: formatMetric(memory?.current, "%"),
      hint: "Host RAM in use",
      percent: memory?.current ?? null,
    },
    {
      label: "Disk",
      icon: <HardDrive className="size-3.5" />,
      series: disk,
      color: "#d97706",
      value: formatMetric(disk?.current, "%"),
      hint: "Root filesystem",
      percent: disk?.current ?? null,
    },
    {
      label: "Load",
      icon: <Gauge className="size-3.5" />,
      series: load,
      color: "#3b82f6",
      value: load?.current !== null && load?.current !== undefined ? load.current.toFixed(2) : "—",
      hint: "1 minute average",
    },
    {
      label: "Network",
      icon: <Network className="size-3.5" />,
      series: networkRx,
      color: "#ec4899",
      value: formatMetric(networkRx?.current, "B/s"),
      hint: `↓ ${formatMetric(networkRx?.current, "B/s")} · ↑ ${formatMetric(networkTx?.current, "B/s")}`,
    },
  ];

  const address =
    health.server.ip === "host.docker.internal" ? "Local Docker host" : health.server.ip || "—";

  const visibleResources = health.resources
    .slice()
    .sort((a, b) => {
      const order = (value: string | null) => (resourceState(value) === "running" ? 0 : 1);
      return order(a.status) - order(b.status);
    })
    .slice(0, 6);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_32px_80px_-48px_rgba(0,0,0,0.65)] sm:p-6"
    >
      <div className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 size-72 rounded-full bg-[#a1a1aa]/10 blur-3xl" />

      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface-2 text-foreground">
            <Server className="size-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                VPS health
              </p>
              <Badge variant="outline" className={cn("gap-1.5", copy.className)}>
                <span className={cn("size-1.5 rounded-full", copy.dot, tone === "healthy" && "animate-pulse")} />
                {copy.label}
              </Badge>
            </div>
            <h2 className="mt-1 truncate text-[20px] font-semibold tracking-[-0.03em] sm:text-[22px]">
              {health.server.name}
            </h2>
            <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
              {address} · updated {formatRelativeTime(health.generated_at)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}>
              <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} />
              Refresh
            </Button>
          )}
          <Button asChild variant="secondary" size="sm">
            <Link href={`/servers/${health.server.uuid}`}>
              Open server
              <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="relative mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {metricTiles.map((tile) => (
          <MetricTile key={tile.label} {...tile} />
        ))}
      </div>

      <div className="relative mt-5 grid gap-4 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className="rounded-2xl border border-border/70 bg-background/25 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[13px] font-semibold tracking-tight">Workload</h3>
              <p className="text-[11px] text-muted-foreground">Everything this host is running.</p>
            </div>
            <Badge variant="outline" className="gap-1.5">
              <Activity className="size-3" />
              {health.counts.running} running
            </Badge>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <CountTile
              icon={<Boxes className="size-3" />}
              label="Apps"
              value={health.counts.applications}
              hint="applications"
              href="/applications"
            />
            <CountTile
              icon={<Database className="size-3" />}
              label="DBs"
              value={health.counts.databases}
              hint="databases"
              href="/databases"
            />
            <CountTile
              icon={<Boxes className="size-3" />}
              label="Services"
              value={health.counts.services}
              hint="services"
              href="/services"
            />
            <CountTile
              icon={<Activity className="size-3" />}
              label="Stopped"
              value={health.counts.stopped}
              hint="needs a look"
              href="/operations"
            />
          </div>

          {visibleResources.length > 0 && (
            <div className="mt-3 divide-y divide-border/60">
              {visibleResources.map((resource) => {
                const state = resourceState(resource.status);
                return (
                  <Link
                    key={`${resource.type}-${resource.uuid}`}
                    href={resourceHref(resource)}
                    className="flex items-center gap-2.5 py-2.5 transition-colors hover:text-foreground"
                  >
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        state === "running"
                          ? "bg-emerald-400"
                          : state === "stopped"
                            ? "bg-rose-400"
                            : "bg-amber-400",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium">{resource.name}</span>
                      <span className="block truncate text-[10.5px] text-muted-foreground">
                        {resourceKindLabel(resource.type)} · {statusLabel(resource.status)}
                      </span>
                    </span>
                    <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border/70 bg-background/25 p-4">
          <h3 className="text-[13px] font-semibold tracking-tight">Host details</h3>
          <p className="text-[11px] text-muted-foreground">Runtime and agent status.</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[11.5px]">
            <div>
              <dt className="text-muted-foreground">Docker</dt>
              <dd className="mt-0.5 truncate font-mono text-[11px]">{health.server.docker_version || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Compose</dt>
              <dd className="mt-0.5 truncate font-mono text-[11px]">{health.server.compose_version || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Address</dt>
              <dd className="mt-0.5 truncate font-mono text-[11px]">{address}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Reachability</dt>
              <dd className="mt-0.5">
                <Badge
                  variant="outline"
                  className={cn(
                    "gap-1.5",
                    health.server.reachable
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      health.server.reachable ? "animate-pulse bg-emerald-500" : "bg-rose-500",
                    )}
                  />
                  {health.server.reachable ? "Online" : "Offline"}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Sentinel</dt>
              <dd className="mt-0.5">
                <Badge variant={health.server.metrics_enabled ? "success" : "outline"}>
                  {health.server.metrics_enabled ? "Reporting" : "Off"}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Window</dt>
              <dd className="mt-0.5 font-mono text-[11px]">60 minutes</dd>
            </div>
          </dl>

          <p className="mt-3 rounded-xl border border-border/60 bg-background/30 px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
            {health.server.metrics_enabled
              ? "Sentinel reports every 60 seconds. Samples are retained for 7 days."
              : health.metrics_message ||
                "Enable Sentinel metrics on the server to stream CPU, memory, disk, and network history."}
          </p>
        </div>
      </div>
    </motion.section>
  );
}
