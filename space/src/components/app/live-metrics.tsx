"use client";

import * as React from "react";
import { Activity, Cpu, HardDrive, MemoryStick, Network, RefreshCw } from "lucide-react";
import type { MetricsPayload } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { MetricChart } from "./metric-chart";
import { cn } from "@/lib/utils";

const RANGES = [
  { label: "15m", minutes: 15 },
  { label: "1h", minutes: 60 },
  { label: "6h", minutes: 360 },
  { label: "24h", minutes: 1440 },
];

const CHARTS = [
  { keys: ["cpu"], title: "CPU", color: "#a78bfa", icon: <Cpu className="size-3.5" /> },
  { keys: ["memory"], title: "Memory", color: "#34d399", icon: <MemoryStick className="size-3.5" /> },
  { keys: ["disk"], title: "Disk", color: "#fbbf24", icon: <HardDrive className="size-3.5" /> },
  { keys: ["network_rx_bytes", "network_rx"], title: "Network in", color: "#60a5fa", icon: <Network className="size-3.5" /> },
  { keys: ["network_tx_bytes", "network_tx"], title: "Network out", color: "#f472b6", icon: <Network className="size-3.5" /> },
];

export function LiveMetrics({
  endpoint,
  title = "Live metrics",
  className,
}: {
  endpoint: string;
  title?: string;
  className?: string;
}) {
  const [minutes, setMinutes] = React.useState(60);
  const [data, setData] = React.useState<MetricsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(
    async (range: number, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const separator = endpoint.includes("?") ? "&" : "?";
        const res = await fetch(`/api/coolify/${endpoint}${separator}minutes=${range}`, { cache: "no-store" });
        const body = (await res.json().catch(() => ({}))) as MetricsPayload & { message?: string; error?: string };
        if (!res.ok) throw new Error(body.message || body.error || "Could not load metrics.");
        setData(body);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load metrics.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [endpoint],
  );

  React.useEffect(() => {
    void load(minutes);
  }, [load, minutes]);

  const series = data?.series ?? {};
  const available = CHARTS.map((chart) => {
    const key = chart.keys.find((candidate) => series[candidate]);
    return key ? { ...chart, series: series[key] } : null;
  }).filter(Boolean) as ({ keys: string[]; title: string; color: string; icon: React.ReactNode; series: MetricsPayload["series"][string] })[];

  return (
    <div className={cn("rounded-2xl border border-border bg-card p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <Activity className="size-4" />
            {title}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {data?.enabled === false
              ? "Metrics are not enabled for this resource."
              : "CPU, memory, disk, and network from the host agent."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border bg-surface-1 p-0.5">
            {RANGES.map((range) => (
              <button
                key={range.minutes}
                type="button"
                onClick={() => setMinutes(range.minutes)}
                className={cn(
                  "rounded-md px-2 py-1 font-mono text-[10px] transition-colors",
                  minutes === range.minutes
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {range.label}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => void load(minutes)}
            disabled={loading}
            aria-label="Refresh metrics"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
          </Button>
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-dashed border-border px-5 py-10 text-center text-[12.5px] text-muted-foreground">
          {/not found/i.test(error)
            ? "Metrics are not available for this resource yet."
            : error}
        </div>
      ) : loading && !data ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-[190px] animate-pulse rounded-2xl border border-border bg-surface-1" />
          ))}
        </div>
      ) : available.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-border px-5 py-10 text-center text-[12.5px] text-muted-foreground">
          {data?.message || "No metrics yet. The agent reports every minute once the resource is running."}
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {available.map((chart) => (
            <MetricChart
              key={chart.title}
              title={chart.title}
              series={chart.series}
              color={chart.color}
              icon={chart.icon}
            />
          ))}
        </div>
      )}
    </div>
  );
}
