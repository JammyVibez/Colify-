"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Rocket } from "lucide-react";
import type { DeploymentRecord } from "@/lib/types";
import { deploymentBadge, deploymentKind } from "@/lib/status";
import { formatDuration } from "@/lib/utils";
import { TimeAgo } from "./time-ago";
import { DeployStatusBadge } from "@/components/app/status-badge";
import { ResourceIcon } from "@/components/app/resource-icon";
import { DeploymentRollbackButton } from "@/components/app/deployment-rollback-button";
import { OneClickRecovery } from "@/components/app/one-click-recovery";
import { EmptyState } from "@/components/app/empty-state";
import { cn } from "@/lib/utils";

type Filter = "all" | "success" | "failed" | "running";

export function DeploymentsList({
  deployments,
}: {
  deployments: DeploymentRecord[];
}) {
  const [filter, setFilter] = React.useState<Filter>("all");

  const counts = React.useMemo(() => {
    const base = { all: deployments.length, success: 0, failed: 0, running: 0 };
    for (const dep of deployments) {
      const kind = deploymentKind(dep.status);
      if (kind === "success") base.success += 1;
      if (kind === "failed") base.failed += 1;
      if (kind === "running" || kind === "queued") base.running += 1;
    }
    return base;
  }, [deployments]);

  const filtered = React.useMemo(
    () =>
      deployments.filter((dep) => {
        if (filter === "all") return true;
        const kind = deploymentKind(dep.status);
        if (filter === "running") return kind === "running" || kind === "queued";
        return kind === filter;
      }),
    [deployments, filter],
  );

  if (deployments.length === 0) {
    return (
      <EmptyState
        icon={Rocket}
        title="No deployments yet"
        description="Deploy an application and every build will be recorded here with logs and duration."
        actionHref="/deploy"
        actionLabel="Deploy an app"
      />
    );
  }

  return (
    <div>
      <div className="mb-5 inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface-1 p-1 text-[12px]">
        {(
          [
            { id: "all", label: "All", count: counts.all },
            { id: "success", label: "Ready", count: counts.success },
            { id: "running", label: "Active", count: counts.running },
            { id: "failed", label: "Failed", count: counts.failed },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              "relative rounded-lg px-3 py-1.5 font-medium transition-colors",
              filter === tab.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {filter === tab.id && (
              <motion.span
                layoutId="deployment-filter-pill"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg border border-border bg-surface-3"
              />
            )}
            <span className="relative">
              {tab.label}
              <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">{tab.count}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
        <div className="hidden grid-cols-[1.5fr_auto_auto_auto_auto] gap-4 border-b border-border/70 px-5 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground lg:grid">
          <span>Application</span>
          <span className="w-24">Status</span>
          <span className="w-16 text-right">Duration</span>
          <span className="w-24 text-right">When</span>
          <span className="w-24 text-right">Action</span>
        </div>

        {filtered.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted-foreground">
            No deployments match this filter.
          </p>
        ) : (
          <div className="divide-y divide-border/60">
            {filtered.map((dep, i) => {
              const kind = deploymentKind(dep.status);
              return (
                <motion.div
                  key={dep.uuid}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(i * 0.025, 0.2) }}
                  className="grid gap-2 px-5 py-3.5 transition-colors hover:bg-surface-1 lg:grid-cols-[1.5fr_auto_auto_auto_auto] lg:items-center lg:gap-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ResourceIcon type="application" size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={dep.application_uuid ? `/applications/${dep.application_uuid}` : "/applications"}
                          className="truncate text-[13.5px] font-medium hover:underline"
                        >
                          {dep.application_name || "Application"}
                        </Link>
                        {dep.commit && (
                          <span className="rounded-md border border-border bg-surface-1 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {String(dep.commit).slice(0, 7)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                        {dep.commit_message || `${deploymentBadge(kind).label} deployment`}
                      </p>
                    </div>
                  </div>
                  <div className="w-fit lg:w-24">
                    <DeployStatusBadge status={dep.status} />
                  </div>
                  <span className="w-fit font-mono text-[11.5px] text-muted-foreground lg:w-16 lg:text-right">
                    {dep.duration_seconds
                      ? `${dep.duration_seconds}s`
                      : formatDuration(dep.created_at, dep.finished_at)}
                  </span>
                  <TimeAgo
                    value={dep.created_at}
                    className="text-[11.5px] text-muted-foreground lg:w-24 lg:text-right"
                  />
                  <div className="flex justify-end gap-1 lg:w-24">
                    {kind === "failed" && dep.application_uuid ? (
                      <OneClickRecovery applicationUuid={dep.application_uuid} />
                    ) : null}
                    {kind === "success" && dep.application_uuid ? (
                      <DeploymentRollbackButton applicationUuid={dep.application_uuid} />
                    ) : null}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
