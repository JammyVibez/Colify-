"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Gauge,
  HardDrive,
  Lightbulb,
  Loader2,
  RefreshCw,
  Timer,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { SpeedAudit, SpeedInsightsPayload } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TimeAgo } from "./time-ago";

type Props = {
  applicationUuid: string;
};

function formatBytes(value: number | null): string {
  if (value === null || value === undefined) return "—";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function scoreTone(score: number): string {
  if (score >= 90) return "text-emerald-400";
  if (score >= 70) return "text-amber-400";
  return "text-rose-400";
}

function scoreRing(score: number): string {
  if (score >= 90) return "stroke-emerald-400";
  if (score >= 70) return "stroke-amber-400";
  return "stroke-rose-400";
}

export function SpeedInsightsTab({ applicationUuid }: Props) {
  const [data, setData] = React.useState<SpeedInsightsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/coolify/space/applications/${encodeURIComponent(applicationUuid)}/speed-insights`,
        { cache: "no-store" },
      );
      const body = (await res.json()) as SpeedInsightsPayload & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not load Speed Insights.");
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Speed Insights.");
    } finally {
      setLoading(false);
    }
  }, [applicationUuid]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const runAudit = async () => {
    if (running) return;
    setRunning(true);
    try {
      const res = await fetch(
        `/api/coolify/space/applications/${encodeURIComponent(applicationUuid)}/speed-insights/run`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const body = (await res.json()) as SpeedInsightsPayload & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "The audit could not run.");
      setData(body);
      toast.success("Speed audit complete", {
        description: `Score ${body.latest?.score ?? 0}/100 from the ${body.region} edge.`,
      });
    } catch (err) {
      toast.error("Audit failed", {
        description: err instanceof Error ? err.message : "Try again in a moment.",
      });
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-4 text-rose-400" />
          <div>
            <p className="text-sm font-medium">Speed Insights could not load</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {error || "Try again in a moment."}
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => void load()}>
              <RefreshCw className="size-3.5" />
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const latest = data.latest;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 p-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
                <Zap className="size-4" />
              </span>
              <h3 className="text-[15px] font-semibold tracking-tight">Speed Insights</h3>
              <Badge variant="outline" className="font-mono text-[10px] uppercase">
                {data.region}
              </Badge>
            </div>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
              A real request from the Space edge to your production domain. It measures DNS,
              connect, TLS, time to first byte, transfer, compression, and cache headers.
            </p>
          </div>
          <Button size="sm" onClick={() => void runAudit()} disabled={running}>
            {running ? <Loader2 className="size-3.5 animate-spin" /> : <Activity className="size-3.5" />}
            {running ? "Measuring" : "Run audit"}
          </Button>
        </div>

        {!latest ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Gauge className="size-7 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium">No audit yet</p>
            <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">
              Run the first audit to get a score, response timings, and recommendations for this
              deployment.
            </p>
            <Button size="sm" className="mt-4" onClick={() => void runAudit()} disabled={running}>
              {running ? <Loader2 className="size-3.5 animate-spin" /> : <Activity className="size-3.5" />}
              Run first audit
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-5 p-5 lg:grid-cols-[auto_1fr]">
              <div className="flex items-center justify-center">
                <ScoreRing audit={latest} />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                <Metric label="Time to first byte" value={latest.ttfb_ms} suffix="ms" icon={Timer} />
                <Metric label="Full response" value={latest.total_ms} suffix="ms" icon={Activity} />
                <Metric label="DNS lookup" value={latest.dns_ms} suffix="ms" icon={Gauge} />
                <Metric label="TLS handshake" value={latest.tls_ms} suffix="ms" icon={Zap} />
                <Metric
                  label="Transferred"
                  value={latest.size_bytes}
                  display={formatBytes(latest.size_bytes)}
                  icon={HardDrive}
                />
                <Metric
                  label="Download"
                  value={latest.download_kbps}
                  display={latest.download_kbps !== null ? `${latest.download_kbps} KB/s` : "—"}
                  icon={ArrowUpRight}
                />
              </div>
            </div>

            <div className="grid gap-0 border-t border-border/70 sm:grid-cols-4 sm:divide-x sm:divide-border/60">
              <Detail label="HTTP" value={latest.status_code ? `HTTP ${latest.status_code}` : "No response"} />
              <Detail label="Protocol" value={latest.http_version || "—"} />
              <Detail label="Compression" value={latest.content_encoding || "None"} />
              <Detail label="Server" value={latest.server || "Unknown"} />
            </div>

            {latest.error && (
              <p className="mx-5 mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12.5px] text-rose-200">
                {latest.error}
              </p>
            )}

            <div className="border-t border-border/70 p-5">
              <div className="flex items-center gap-2">
                <Lightbulb className="size-4 text-amber-300" />
                <h4 className="text-[13.5px] font-semibold">Recommendations</h4>
              </div>
              <ul className="mt-3 grid gap-2 lg:grid-cols-2">
                {data.recommendations.map((tip) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2.5 rounded-xl border border-border bg-surface-1 px-3.5 py-3 text-[12.5px] leading-relaxed text-muted-foreground"
                  >
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>

      {data.history.length > 1 && <HistoryPanel history={data.history} />}
    </div>
  );
}

function ScoreRing({ audit }: { audit: SpeedAudit }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - audit.score / 100);

  return (
    <div className="relative flex size-40 items-center justify-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          strokeWidth="6"
          className="stroke-surface-3"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn("transition-[stroke-dashoffset] duration-700", scoreRing(audit.score))}
        />
      </svg>
      <div className="text-center">
        <p className={cn("text-[38px] font-semibold leading-none tabular-nums", scoreTone(audit.score))}>
          {audit.score}
        </p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Grade {audit.grade}
        </p>
        <p className="mt-2 max-w-[7rem] truncate font-mono text-[9.5px] text-muted-foreground">
          {audit.url.replace(/^https?:\/\//, "")}
        </p>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  suffix,
  display,
  icon: Icon,
}: {
  label: string;
  value: number | null;
  suffix?: string;
  display?: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-1 px-3.5 py-3">
      <p className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
        <Icon className="size-3" />
        {label}
      </p>
      <p className="mt-1.5 text-lg font-semibold tabular-nums">
        {display ?? (value !== null ? `${value}${suffix ?? ""}` : "—")}
      </p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-5 py-3.5">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 truncate text-[12.5px] font-medium">{value}</p>
    </div>
  );
}

function HistoryPanel({ history }: { history: SpeedAudit[] }) {
  const ordered = [...history].reverse();
  const max = Math.max(...ordered.map((audit) => audit.score), 100);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-border/70 p-5">
        <div>
          <h4 className="text-[14px] font-semibold tracking-tight">Score history</h4>
          <p className="mt-1 text-[12.5px] text-muted-foreground">The last {history.length} audits.</p>
        </div>
        <Badge variant="outline" className="font-mono text-[10px]">
          {history[0]?.created_at ? <TimeAgo value={history[0].created_at} /> : "—"}
        </Badge>
      </div>
      <div className="flex h-28 items-end gap-1.5 px-5 pt-5">
        {ordered.map((audit) => (
          <div
            key={audit.uuid}
            className="group relative flex-1 rounded-t-md bg-gradient-to-t from-surface-3 to-foreground/20 transition-all hover:from-primary/40 hover:to-primary"
            style={{ height: `${Math.max(8, (audit.score / max) * 100)}%` }}
            title={`${audit.score}/100 · ${audit.ttfb_ms ?? "—"} ms TTFB`}
          />
        ))}
      </div>
      <div className="overflow-x-auto px-5 pb-5 pt-3">
        <table className="w-full min-w-[520px] text-left text-[12px]">
          <thead>
            <tr className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
              <th className="pb-2 font-normal">When</th>
              <th className="pb-2 font-normal">Score</th>
              <th className="pb-2 font-normal">TTFB</th>
              <th className="pb-2 font-normal">Total</th>
              <th className="pb-2 text-right font-normal">Size</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {history.slice(0, 8).map((audit) => (
              <tr key={audit.uuid}>
                <td className="py-2.5 text-muted-foreground">
                  <TimeAgo value={audit.created_at} />
                </td>
                <td className="py-2.5">
                  <span className={cn("font-mono font-semibold", scoreTone(audit.score))}>
                    {audit.score}
                  </span>
                  <span className="ml-1 font-mono text-[10px] text-muted-foreground">{audit.grade}</span>
                </td>
                <td className="py-2.5 font-mono tabular-nums">{audit.ttfb_ms ?? "—"} ms</td>
                <td className="py-2.5 font-mono tabular-nums">{audit.total_ms ?? "—"} ms</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatBytes(audit.size_bytes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
