"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Gauge,
  Loader2,
  RefreshCw,
  Timer,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { SpeedAudit, SpeedOverview } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TimeAgo } from "./time-ago";

type Props = {
  initial: SpeedOverview;
};

function tone(score: number): string {
  if (score >= 90) return "text-emerald-400";
  if (score >= 70) return "text-amber-400";
  return "text-rose-400";
}

function ring(score: number): string {
  if (score >= 90) return "stroke-emerald-400";
  if (score >= 70) return "stroke-amber-400";
  return "stroke-rose-400";
}

export function SpeedOverviewView({ initial }: Props) {
  const [data, setData] = React.useState(initial);
  const [running, setRunning] = React.useState<string | null>(null);

  const refresh = async () => {
    const res = await fetch("/api/coolify/space/speed-insights", { cache: "no-store" });
    const body = (await res.json()) as SpeedOverview;
    if (res.ok) setData(body);
  };

  const runAudit = async (uuid: string) => {
    if (running) return;
    setRunning(uuid);
    try {
      const res = await fetch(
        `/api/coolify/space/applications/${encodeURIComponent(uuid)}/speed-insights/run`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const body = (await res.json()) as { latest?: SpeedAudit; message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "The audit could not run.");
      await refresh();
      toast.success("Speed audit complete", {
        description: body.latest ? `Score ${body.latest.score}/100.` : "Audit saved.",
      });
    } catch (err) {
      toast.error("Audit failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setRunning(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Average", data.summary.average_score !== null ? Math.round(data.summary.average_score) : "—", "text-foreground"],
          ["Measured", data.summary.measured, "text-foreground"],
          ["Fast (90+)", data.summary.fast, "text-emerald-400"],
          ["Needs work", data.summary.needs_work, "text-rose-400"],
        ].map(([label, value, text]) => (
          <div key={String(label)} className="rounded-2xl border border-border bg-card p-4">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
              {label}
            </p>
            <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums", text)}>{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          {data.summary.measured} of {data.summary.applications} applications measured from the
          Space edge.
        </p>
        <Button variant="outline" size="sm" onClick={() => void refresh()}>
          <RefreshCw className="size-3.5" />
          Refresh
        </Button>
      </div>

      {data.applications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <Gauge className="size-7 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">No applications to measure</p>
          <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">
            Deploy an application, then run a speed audit from its Speed tab.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/deploy">
              Deploy an application
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {data.applications.map((application) => (
            <section
              key={application.uuid}
              className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-border/70 p-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
                      <Zap className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold">{application.name}</p>
                      <p className="truncate font-mono text-[10px] text-muted-foreground">
                        {application.fqdn?.replace(/^https?:\/\//, "") || "No domain"}
                      </p>
                    </div>
                  </div>
                </div>
                {application.latest ? (
                  <MiniRing audit={application.latest} />
                ) : (
                  <Badge variant="outline">Not measured</Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-4">
                <SmallMetric label="TTFB" value={application.latest?.ttfb_ms} suffix="ms" icon={Timer} />
                <SmallMetric label="Total" value={application.latest?.total_ms} suffix="ms" icon={Activity} />
                <SmallMetric label="DNS" value={application.latest?.dns_ms} suffix="ms" icon={Gauge} />
                <SmallMetric label="TLS" value={application.latest?.tls_ms} suffix="ms" icon={Zap} />
              </div>

              {application.latest ? (
                <p className="px-4 pb-3 text-[11.5px] text-muted-foreground">
                  Last measured <TimeAgo value={application.latest.created_at} />
                  {application.latest.status_code ? ` · HTTP ${application.latest.status_code}` : ""}
                </p>
              ) : (
                <p className="px-4 pb-3 text-[11.5px] text-muted-foreground">
                  Run the first audit to establish a baseline.
                </p>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-border/70 px-4 py-3">
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/applications/${application.uuid}`}>
                    Open app
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void runAudit(application.uuid)}
                  disabled={running !== null || !application.fqdn}
                >
                  {running === application.uuid ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Activity className="size-3.5" />
                  )}
                  Run audit
                </Button>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function MiniRing({ audit }: { audit: SpeedAudit }) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - audit.score / 100);

  return (
    <div className="relative flex size-14 shrink-0 items-center justify-center">
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
        <circle cx="22" cy="22" r={radius} fill="none" strokeWidth="3" className="stroke-surface-3" />
        <circle
          cx="22"
          cy="22"
          r={radius}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={ring(audit.score)}
        />
      </svg>
      <span className={cn("text-[15px] font-semibold tabular-nums", tone(audit.score))}>
        {audit.score}
      </span>
    </div>
  );
}

function SmallMetric({
  label,
  value,
  suffix,
  icon: Icon,
}: {
  label: string;
  value: number | null | undefined;
  suffix: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface-1 px-2.5 py-2">
      <p className="flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted-foreground">
        <Icon className="size-2.5" />
        {label}
      </p>
      <p className="mt-1 font-mono text-[12px] font-semibold tabular-nums">
        {value !== null && value !== undefined ? `${value}${suffix}` : "—"}
      </p>
    </div>
  );
}
