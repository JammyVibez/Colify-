"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Clock3, ListOrdered, Loader2, Radio, TriangleAlert } from "lucide-react";
import type { DeploymentProgress } from "@/lib/types";
import { DeployStatusBadge } from "./status-badge";
import { cn } from "@/lib/utils";

function elapsedLabel(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}

export function DeploymentProgressPanel({
  progress,
  className,
  compact = false,
}: {
  progress: DeploymentProgress | null;
  className?: string;
  compact?: boolean;
}) {
  if (!progress) return null;

  const queued = progress.stage === "queued";
  const building = progress.stage === "building";
  const live = progress.stage === "live";
  const failed = progress.stage === "failed" || progress.stage === "cancelled";
  const reason = progress.queue.reason ?? progress.latest_log;
  const Icon = live ? CheckCircle2 : failed ? TriangleAlert : queued ? ListOrdered : building ? Loader2 : Radio;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-surface-1",
        compact ? "px-3 py-2.5" : "px-3.5 py-3",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            className={cn(
              "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border",
              live
                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                : failed
                  ? "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                  : "border-primary/25 bg-primary/10 text-foreground",
            )}
          >
            <Icon className={cn("size-3.5", building && "animate-spin")} />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[12.5px] font-medium">
              {progress.stage_label}
              {queued && progress.queue.position ? (
                <span className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                  Queue #{progress.queue.position}
                </span>
              ) : null}
              {progress.queue.capacity !== null && !progress.is_final ? (
                <span className="font-mono text-[10px] text-muted-foreground">
                  {progress.queue.running}/{progress.queue.capacity} slots
                </span>
              ) : null}
            </p>
            {reason ? (
              <p className={cn("mt-0.5 truncate text-[11.5px] text-muted-foreground", compact && "max-w-[42ch]")}>
                {reason}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <DeployStatusBadge status={progress.status} />
          <span className="inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-muted-foreground">
            <Clock3 className="size-2.5" />
            {elapsedLabel(progress.elapsed_seconds)}
          </span>
        </div>
      </div>

      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-surface-3">
        {building ? (
          <motion.div
            initial={{ x: "-40%" }}
            animate={{ x: "140%" }}
            transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
            className="h-full w-1/3 rounded-full bg-emerald-400/80"
          />
        ) : (
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              live ? "w-full bg-emerald-400/80" : failed ? "w-full bg-rose-400/70" : "w-0",
            )}
          />
        )}
      </div>
    </div>
  );
}
