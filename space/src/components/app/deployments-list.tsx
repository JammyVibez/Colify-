"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ListOrdered, Loader2, Rocket, X } from "lucide-react";
import { toast } from "sonner";
import type { DeploymentRecord } from "@/lib/types";
import { deploymentBadge, deploymentKind } from "@/lib/status";
import { formatDuration } from "@/lib/utils";
import { TimeAgo } from "./time-ago";
import { DeployStatusBadge } from "@/components/app/status-badge";
import { ResourceIcon } from "@/components/app/resource-icon";
import { DeploymentRollbackButton } from "@/components/app/deployment-rollback-button";
import { OneClickRecovery } from "@/components/app/one-click-recovery";
import { EmptyState } from "@/components/app/empty-state";
import { DeploymentLogsButton } from "@/components/app/deployment-logs-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Filter = "all" | "success" | "failed" | "running";

const ACTIVE_STATUSES = new Set(["queued", "in_progress", "running"]);

function DeploymentQueue({ deployments }: { deployments: DeploymentRecord[] }) {
  const router = useRouter();
  const [cancelling, setCancelling] = React.useState<string | null>(null);
  const active = React.useMemo(
    () =>
      deployments
        .filter((deployment) => ACTIVE_STATUSES.has(String(deployment.status)))
        .sort((left, right) => String(left.created_at ?? "").localeCompare(String(right.created_at ?? ""))),
    [deployments],
  );

  if (active.length === 0) return null;

  const cancel = async (uuid: string) => {
    if (cancelling) return;
    setCancelling(uuid);
    try {
      const res = await fetch(`/api/coolify/deployments/${encodeURIComponent(uuid)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not cancel the deployment.");
      toast.success("Deployment cancelled");
      router.refresh();
    } catch (err) {
      toast.error("Cancel failed", {
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setCancelling(null);
    }
  };

  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-border bg-surface-1">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <ListOrdered className="size-3.5" />
          </span>
          <div>
            <h2 className="text-[13.5px] font-semibold tracking-tight">Deployment queue</h2>
            <p className="text-[11.5px] text-muted-foreground">
              {active.length} build{active.length === 1 ? "" : "s"} waiting or running, newest last.
            </p>
          </div>
        </div>
        <Link href="/deployments" className="text-[11.5px] font-medium text-foreground hover:underline">
          Live view
        </Link>
      </div>

      <div className="divide-y divide-border/60">
        {active.map((deployment, index) => (
          <div
            key={deployment.uuid}
            className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-1/70 sm:px-5"
          >
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface-1 font-mono text-[10.5px] text-muted-foreground">
              #{index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={
                    deployment.application_uuid
                      ? `/applications/${deployment.application_uuid}`
                      : "/applications"
                  }
                  className="truncate text-[13px] font-medium hover:underline"
                >
                  {deployment.application_name || "Application"}
                </Link>
                <DeployStatusBadge status={deployment.status} />
              </div>
              <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                {deployment.commit_message || "Queued deployment"}
                {deployment.commit ? ` · ${String(deployment.commit).slice(0, 7)}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <DeploymentLogsButton
                deploymentUuid={deployment.uuid}
                initialLogs={deployment.logs}
                status={deployment.status}
                applicationName={deployment.application_name}
                iconOnly
              />
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => void cancel(deployment.uuid)}
                disabled={cancelling !== null}
              >
                {cancelling === deployment.uuid ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <X className="size-3" />
                )}
                Cancel
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DeploymentsList({
  deployments,
}: {
  deployments: DeploymentRecord[];
}) {
  const [filter, setFilter] = React.useState<Filter>("all");
  const router = useRouter();
  const [cancelling, setCancelling] = React.useState<string | null>(null);

  const cancel = async (uuid: string) => {
    if (cancelling) return;
    setCancelling(uuid);
    try {
      const res = await fetch(`/api/coolify/deployments/${encodeURIComponent(uuid)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not cancel the deployment.");
      toast.success("Deployment cancelled");
      router.refresh();
    } catch (err) {
      toast.error("Cancel failed", {
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setCancelling(null);
    }
  };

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
      <DeploymentQueue deployments={deployments} />

      <div className="mb-4 flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-border bg-surface-1 p-1 text-[12px] no-scrollbar sm:mb-5 sm:w-auto sm:inline-flex">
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
              "relative flex-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-medium transition-colors sm:flex-none sm:px-3",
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
                  className="group grid gap-2 px-4 py-3.5 transition-colors hover:bg-surface-1 active:bg-surface-2/70 sm:px-5 lg:grid-cols-[1.5fr_auto_auto_auto_auto] lg:items-center lg:gap-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <ResourceIcon type="application" size="sm" />
                    <div className="min-w-0 flex-1">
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
                      <p className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground sm:truncate">
                        {dep.commit_message || `${deploymentBadge(kind).label} deployment`}
                      </p>
                    </div>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-1.5 lg:contents">
                    <div className="w-fit lg:w-24">
                      <DeployStatusBadge status={dep.status} />
                    </div>
                    <span className="w-fit rounded-md bg-surface-1 px-1.5 py-0.5 font-mono text-[10.5px] text-muted-foreground lg:w-16 lg:bg-transparent lg:p-0 lg:text-right lg:text-[11.5px]">
                      {dep.duration_seconds
                        ? `${dep.duration_seconds}s`
                        : formatDuration(dep.created_at, dep.finished_at)}
                    </span>
                    <TimeAgo
                      value={dep.created_at}
                      className="text-[10.5px] text-muted-foreground lg:w-24 lg:text-right lg:text-[11.5px]"
                    />
                    <div className="ml-auto flex items-center gap-1 lg:ml-0 lg:w-auto lg:justify-end">
                      <DeploymentLogsButton
                        deploymentUuid={dep.uuid}
                        initialLogs={dep.logs}
                        status={dep.status}
                        applicationName={dep.application_name}
                        iconOnly
                      />
                      {ACTIVE_STATUSES.has(String(dep.status)) ? (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => void cancel(dep.uuid)}
                          disabled={cancelling !== null}
                        >
                          {cancelling === dep.uuid ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <X className="size-3" />
                          )}
                          Cancel
                        </Button>
                      ) : null}
                      {kind === "failed" && dep.application_uuid ? (
                        <OneClickRecovery applicationUuid={dep.application_uuid} />
                      ) : null}
                      {kind === "success" && dep.application_uuid ? (
                        <DeploymentRollbackButton applicationUuid={dep.application_uuid} />
                      ) : null}
                    </div>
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
