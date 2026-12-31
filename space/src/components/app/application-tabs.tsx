"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Clock,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitPullRequest,
  Globe2,
  History,
  KeyRound,
  LayoutGrid,
  RotateCcw,
  Settings,
  Terminal,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { Application, DeploymentRecord, EnvVar } from "@/lib/types";
import { formatDateTime, formatDuration, hostnameFromUrl } from "@/lib/utils";
import { TimeAgo } from "./time-ago";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EnvManager } from "./env-manager";
import { LogsPanel } from "./logs-panel";
import { DeployStatusBadge } from "./status-badge";
import { Badge } from "@/components/ui/badge";
import { ResourceIcon } from "./resource-icon";
import { ApplicationSettingsTab } from "./application-settings-tab";
import { ApplicationRollbackTab } from "./application-rollback-tab";
import { LiveMetrics } from "./live-metrics";
import { AutoDeployCard } from "./auto-deploy-card";
import { DeploymentLogsButton } from "./deployment-logs-button";
import { ApplicationPreviewsTab } from "./application-previews-tab";
import { DomainsTab } from "./domains-tab";
import { SpeedInsightsTab } from "./speed-insights-tab";
import { Button } from "@/components/ui/button";

export function ApplicationTabs({
  application,
  envs,
  deployments,
}: {
  application: Application;
  envs: EnvVar[];
  deployments: DeploymentRecord[];
}) {
  const domain = hostnameFromUrl(application.fqdn);
  const router = useRouter();
  const [cancelling, setCancelling] = React.useState<string | null>(null);

  const cancelDeployment = async (uuid: string) => {
    if (cancelling) return;
    setCancelling(uuid);
    try {
      const res = await fetch(`/api/coolify/deployments/${encodeURIComponent(uuid)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not cancel the deployment.");
      toast.success("Deployment cancelled");
      router.refresh();
    } catch (err) {
      toast.error("Cancel failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setCancelling(null);
    }
  };

  return (
    <Tabs defaultValue="overview" className="w-full">
      <div className="overflow-x-auto no-scrollbar">
        <TabsList className="h-11">
          <TabsTrigger value="overview">
            <LayoutGrid />
            Overview
          </TabsTrigger>
          <TabsTrigger value="domains">
            <Globe2 />
            Domains
          </TabsTrigger>
          <TabsTrigger value="speed">
            <Zap />
            Speed
          </TabsTrigger>
          <TabsTrigger value="metrics">
            <Activity />
            Metrics
          </TabsTrigger>
          <TabsTrigger value="env">
            <KeyRound />
            Environment
            <span className="ml-1 rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground">
              {new Set(envs.map((env) => env.key)).size}
            </span>
          </TabsTrigger>
          <TabsTrigger value="deployments">
            <History />
            Deployments
            <span className="ml-1 rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground">
              {deployments.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="previews">
            <GitPullRequest />
            Previews
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings />
            Settings
          </TabsTrigger>
          <TabsTrigger value="rollback">
            <RotateCcw />
            Rollback
          </TabsTrigger>
          <TabsTrigger value="logs">
            <Terminal />
            Logs
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="overview">
        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
            <h3 className="text-[15px] font-semibold tracking-tight">Configuration</h3>
            <dl className="mt-4 space-y-3.5 text-[13px]">
              <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-3.5">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <FileCode2 className="size-3.5" />
                  Repository
                </dt>
                <dd className="min-w-0 max-w-[62%] break-anywhere text-right font-mono text-[11.5px]">
                  {application.git_repository ? (
                    <a
                      href={application.git_repository}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex max-w-full min-w-0 items-start gap-1 text-left text-foreground/80 hover:underline"
                    >
                      <span className="min-w-0 break-anywhere">
                        {application.git_repository.replace(/^https?:\/\/(www\.)?/, "")}
                      </span>
                      <ExternalLink className="mt-0.5 size-3 shrink-0" />
                    </a>
                  ) : (
                    "Container image"
                  )}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-3.5">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <GitBranch className="size-3.5" />
                  Branch
                </dt>
                <dd className="min-w-0 break-anywhere text-right font-mono text-[11.5px]">
                  {application.git_branch || "—"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-3.5">
                <dt className="text-muted-foreground">Build pack</dt>
                <dd>
                  <Badge variant="primary" className="font-mono text-[10.5px] uppercase">
                    {application.build_pack || "auto"}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-3.5">
                <dt className="text-muted-foreground">Domain</dt>
                <dd className="min-w-0 max-w-[62%] text-right font-mono text-[11.5px]">
                  {domain ? (
                    <a
                      href={application.fqdn?.startsWith("http") ? application.fqdn : `https://${domain}`}
                      target="_blank"
                      rel="noreferrer"
                      title={domain}
                      className="inline-flex max-w-full min-w-0 items-center gap-1 text-foreground/80 hover:underline"
                    >
                      <span className="truncate">{domain}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  ) : (
                    "Not set"
                  )}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-3.5">
                <dt className="text-muted-foreground">Application ID</dt>
                <dd className="min-w-0 break-all text-right font-mono text-[11.5px]">
                  {application.uuid}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="size-3.5" />
                  Created
                </dt>
                <dd className="text-[12px]">{formatDateTime(application.created_at)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold tracking-tight">Latest deployment</h3>
              <Badge variant="outline">{deployments.length} total</Badge>
            </div>
            {deployments.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 py-10 text-center">
                <History className="size-5 text-muted-foreground/60" />
                <p className="mt-2 text-sm text-muted-foreground">No deployments recorded yet.</p>
              </div>
            ) : (
              <>
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-border bg-surface-1 p-4">
                  <ResourceIcon type="application" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13.5px] font-medium">
                        {deployments[0].commit ? String(deployments[0].commit).slice(0, 7) : "deploy"}
                      </p>
                      <DeployStatusBadge status={deployments[0].status} />
                    </div>
                    <p className="mt-1 line-clamp-2 break-anywhere text-[12.5px] text-muted-foreground">
                      {deployments[0].commit_message || "Deployment"}
                    </p>
                    <p className="mt-2 font-mono text-[10.5px] text-muted-foreground">
                      <TimeAgo value={deployments[0].created_at} /> ·{" "}
                      {deployments[0].duration_seconds
                        ? `${deployments[0].duration_seconds}s`
                        : formatDuration(deployments[0].created_at, deployments[0].finished_at)}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-border bg-surface-1 p-3">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Ready deploys
                    </p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {deployments.filter((d) => d.status === "finished").length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-1 p-3">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Failed
                    </p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {deployments.filter((d) => d.status === "failed").length}
                    </p>
                  </div>
                </div>
                <Link
                  href="/deployments"
                  className="mt-4 inline-flex items-center gap-1 text-[12.5px] font-medium text-foreground hover:underline"
                >
                  View all deployments
                </Link>
              </>
            )}
          </section>
        </div>

        <div className="mt-4 grid gap-4">
          <AutoDeployCard application={application} />
          <LiveMetrics
            endpoint={`applications/${encodeURIComponent(application.uuid)}/metrics`}
            title="Live application metrics"
          />
        </div>
      </TabsContent>

      <TabsContent value="domains">
        <DomainsTab applicationUuid={application.uuid} />
      </TabsContent>

      <TabsContent value="speed">
        <SpeedInsightsTab applicationUuid={application.uuid} />
      </TabsContent>

      <TabsContent value="metrics">
        <LiveMetrics
          endpoint={`applications/${encodeURIComponent(application.uuid)}/metrics`}
          title="Application metrics"
        />
      </TabsContent>

      <TabsContent value="env">
        <div className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
          <EnvManager applicationUuid={application.uuid} envs={envs} />
        </div>
      </TabsContent>

      <TabsContent value="deployments">
        <div className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
          <div className="hidden grid-cols-[1fr_auto_auto_auto_auto] gap-4 border-b border-border/70 px-5 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground sm:grid">
            <span>Commit</span>
            <span>Status</span>
            <span>Duration</span>
            <span>When</span>
            <span className="text-right">Action</span>
          </div>
          {deployments.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              No deployments recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {deployments.map((dep) => (
                <div
                  key={dep.uuid}
                  className="grid gap-2 px-5 py-3.5 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-center sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {dep.commit_message || "Deployment"}
                    </p>
                    <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                      {dep.commit ? String(dep.commit).slice(0, 7) : dep.uuid}
                    </p>
                  </div>
                  <DeployStatusBadge status={dep.status} />
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {dep.duration_seconds
                      ? `${dep.duration_seconds}s`
                      : formatDuration(dep.created_at, dep.finished_at)}
                  </span>
                  <TimeAgo value={dep.created_at} className="text-[11px] text-muted-foreground" />
                  <div className="flex items-center gap-1.5 sm:justify-end">
                    <DeploymentLogsButton
                      deploymentUuid={dep.uuid}
                      initialLogs={dep.logs}
                      status={dep.status}
                      applicationName={application.name}
                      iconOnly
                    />
                    {dep.status === "queued" || dep.status === "in_progress" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void cancelDeployment(dep.uuid)}
                        disabled={cancelling !== null}
                      >
                        {cancelling === dep.uuid ? "Cancelling..." : "Cancel"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </TabsContent>

      <TabsContent value="previews">
        <ApplicationPreviewsTab application={application} />
      </TabsContent>

      <TabsContent value="settings">
        <ApplicationSettingsTab application={application} />
      </TabsContent>

      <TabsContent value="rollback">
        <ApplicationRollbackTab applicationUuid={application.uuid} />
      </TabsContent>

      <TabsContent value="logs">
        <div className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
          <LogsPanel applicationUuid={application.uuid} />
        </div>
      </TabsContent>
    </Tabs>
  );
}
