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

  return (
    <div className="mb-4 grid gap-3 sm:grid-cols-3">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card/80 px-4 py-3 backdrop-blur">
        <span className="relative flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
          <Radio className={cn("size-3.5", connected && "text-emerald-400")} />
          {connected ? <span className="absolute right-1 top-1 size-1.5 animate-pulse rounded-full bg-emerald-400" /> : null}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] text-muted-foreground">Live deploys</p>
          <p className="text-[14px] font-semibold tabular-nums">
            {running} running <span className="font-normal text-muted-foreground">· {queued} queued</span>
          </p>
        </div>
        <Link href="/deployments" className="ml-auto text-muted-foreground hover:text-foreground">
          <ArrowUpRight className="size-3.5" />
        </Link>
      </div>

      <Link href="/operations" className="flex items-center gap-3 rounded-2xl border border-border bg-card/80 px-4 py-3 backdrop-blur transition-colors hover:border-foreground/20">
        <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
          <TriangleAlert className={cn("size-3.5", alerts > 0 && "text-amber-400")} />
        </span>
        <div>
          <p className="text-[11px] text-muted-foreground">Open alerts</p>
          <p className="text-[14px] font-semibold tabular-nums">{alerts || "None"}</p>
        </div>
        <Badge variant={alerts > 0 ? "warning" : "outline"} className="ml-auto">
          {alerts > 0 ? "review" : "healthy"}
        </Badge>
      </Link>

      <Link href="/usage" className="flex items-center gap-3 rounded-2xl border border-border bg-card/80 px-4 py-3 backdrop-blur transition-colors hover:border-foreground/20">
        <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
          <DollarSign className="size-3.5" />
        </span>
        <div>
          <p className="text-[11px] text-muted-foreground">Forecast this month</p>
          <p className="text-[14px] font-semibold tabular-nums">{forecast}</p>
        </div>
        <Activity className="ml-auto size-3.5 text-muted-foreground" />
      </Link>
    </div>
  );
}
