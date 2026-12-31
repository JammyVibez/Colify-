"use client";

import Link from "next/link";
import { Activity, ArrowUpRight, DollarSign, Radio, TriangleAlert } from "lucide-react";
import { useSpaceLive } from "@/lib/use-space-live";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function LiveOpsStrip() {
  const { snapshot, connected } = useSpaceLive();
  const running = snapshot?.deployments.filter((deployment) => deployment.status === "in_progress").length ?? 0;
  const queued = snapshot?.deployments.filter((deployment) => deployment.status === "queued").length ?? 0;
  const alerts = snapshot?.alerts.length ?? 0;
  const forecast = snapshot ? `$${(snapshot.cost.forecast_cents / 100).toFixed(2)}` : "—";
  const capacity = snapshot?.build_queue?.capacity ?? null;
  const available = snapshot?.build_queue?.slots_available ?? null;
  const busySlots = capacity !== null && available !== null ? capacity - available : null;

  return (
    <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
      <div className="group flex min-h-[72px] flex-col justify-between gap-1.5 rounded-2xl border border-border bg-card/80 px-3 py-2.5 backdrop-blur sm:min-h-0 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3">
        <span className="relative hidden size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-1 sm:flex">
          <Radio className={cn("size-3.5", connected && "text-emerald-400")} />
          {connected ? <span className="absolute right-1 top-1 size-1.5 animate-pulse rounded-full bg-emerald-400" /> : null}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[9.5px] text-muted-foreground sm:text-[11px]">Live deploys</p>
          <p className="mt-0.5 text-[12.5px] font-semibold tabular-nums leading-tight sm:text-[14px]">
            {running} running <span className="font-normal text-muted-foreground">· {queued} queued</span>
          </p>
          {capacity !== null && busySlots !== null ? (
            <p className="mt-0.5 hidden font-mono text-[9px] text-muted-foreground sm:block">
              {busySlots}/{capacity} build slots
            </p>
          ) : null}
        </div>
        <Link href="/deployments" className="hidden text-muted-foreground transition-colors hover:text-foreground sm:ml-auto sm:block">
          <ArrowUpRight className="size-3.5" />
        </Link>
      </div>

      <Link
        href="/operations"
        className="group flex min-h-[72px] flex-col justify-between gap-1.5 rounded-2xl border border-border bg-card/80 px-3 py-2.5 backdrop-blur transition-colors hover:border-foreground/20 hover:bg-card sm:min-h-0 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3"
      >
        <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-1 sm:flex">
          <TriangleAlert className={cn("size-3.5", alerts > 0 && "text-amber-400")} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[9.5px] text-muted-foreground sm:text-[11px]">Open alerts</p>
          <p className="mt-0.5 text-[12.5px] font-semibold tabular-nums leading-tight sm:text-[14px]">{alerts || "None"}</p>
        </div>
        <Badge variant={alerts > 0 ? "warning" : "outline"} className="ml-auto hidden sm:inline-flex">
          {alerts > 0 ? "review" : "healthy"}
        </Badge>
      </Link>

      <Link
        href="/usage"
        className="group flex min-h-[72px] flex-col justify-between gap-1.5 rounded-2xl border border-border bg-card/80 px-3 py-2.5 backdrop-blur transition-colors hover:border-foreground/20 hover:bg-card sm:min-h-0 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-3"
      >
        <span className="hidden size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-1 sm:flex">
          <DollarSign className="size-3.5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[9.5px] text-muted-foreground sm:text-[11px]">
            <span className="sm:hidden">Forecast</span>
            <span className="hidden sm:inline">Forecast this month</span>
          </p>
          <p className="mt-0.5 text-[12.5px] font-semibold tabular-nums leading-tight sm:text-[14px]">{forecast}</p>
        </div>
        <Activity className="ml-auto hidden size-3.5 text-muted-foreground sm:block" />
      </Link>
    </div>
  );
}
