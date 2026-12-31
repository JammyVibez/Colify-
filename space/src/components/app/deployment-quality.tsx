"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Gauge, Timer, TrendingDown, Zap } from "lucide-react";
import type { DeploymentRecord } from "@/lib/types";
import { deploymentKind } from "@/lib/status";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function secondsFor(deployment: DeploymentRecord): number | null {
  if (deployment.duration_seconds && deployment.duration_seconds > 0) return deployment.duration_seconds;
  if (!deployment.created_at || !deployment.finished_at) return null;
  const start = new Date(deployment.created_at).getTime();
  const end = new Date(deployment.finished_at).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(0, Math.round((end - start) / 1000));
}

function durationLabel(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}

export function DeploymentQuality({
  deployments,
  className,
}: {
  deployments: DeploymentRecord[];
  className?: string;
}) {
  const stats = React.useMemo(() => {
    const completed = deployments.filter((deployment) => ["success", "failed"].includes(deploymentKind(deployment.status)));
    const successful = completed.filter((deployment) => deploymentKind(deployment.status) === "success").length;
    const failed = completed.length - successful;
    const durations = completed
      .map(secondsFor)
      .filter((value): value is number => value !== null)
      .sort((left, right) => left - right);
    const average = durations.length
      ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length)
      : null;
    const median = durations.length ? durations[Math.floor(durations.length / 2)] : null;
    const latest = deployments.find((deployment) => secondsFor(deployment) !== null) ?? null;

    return {
      completed: completed.length,
      successful,
      failed,
      average,
      median,
      latest,
      rate: completed.length ? Math.round((successful / completed.length) * 100) : null,
    };
  }, [deployments]);

  const circumference = 2 * Math.PI * 28;
  const progress = stats.rate ?? 0;

  return (
    <section className={cn("flex flex-col rounded-2xl border border-border bg-card p-4 backdrop-blur-xl sm:p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <Gauge className="size-4" />
            Deployment quality
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">Across the recent build history.</p>
        </div>
        <Button asChild variant="ghost" size="xs">
          <Link href="/deployments">
            All
            <ArrowUpRight className="size-3" />
          </Link>
        </Button>
      </div>

      <div className="mt-4 flex items-center gap-4 rounded-xl border border-border bg-surface-1 p-3.5">
        <div className="relative size-[76px] shrink-0">
          <svg viewBox="0 0 72 72" className="size-full -rotate-90">
            <circle cx="36" cy="36" r="28" fill="none" stroke="currentColor" strokeOpacity="0.09" strokeWidth="6" />
            <motion.circle
              cx="36"
              cy="36"
              r="28"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference - (progress / 100) * circumference }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[18px] font-semibold leading-none tabular-nums">
              {stats.rate === null ? "—" : `${stats.rate}%`}
            </span>
            <span className="mt-1 font-mono text-[8px] uppercase tracking-[0.12em] text-muted-foreground">success</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-2 text-[11.5px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Timer className="size-3" />
              Average
            </span>
            <span className="font-mono tabular-nums">{durationLabel(stats.average)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Zap className="size-3" />
              Median
            </span>
            <span className="font-mono tabular-nums">{durationLabel(stats.median)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <TrendingDown className="size-3" />
              Failed
            </span>
            <span className={cn("font-mono tabular-nums", stats.failed > 0 && "text-rose-600 dark:text-rose-300")}>
              {stats.failed}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-1 px-3.5 py-2.5 text-[11.5px]">
        <span className="truncate text-muted-foreground">
          {stats.latest
            ? `Last build · ${stats.latest.application_name || "application"}`
            : "No completed builds yet"}
        </span>
        <span className="shrink-0 font-mono tabular-nums">
          {stats.latest ? durationLabel(secondsFor(stats.latest)) : "—"}
        </span>
      </div>
    </section>
  );
}
