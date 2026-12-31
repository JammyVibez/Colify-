import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock3,
  Database,
  FolderKanban,
  GitBranch,
  Layers,
  Rocket,
  Server,
  TriangleAlert,
  UploadCloud,
} from "lucide-react";
import { getDashboardData, activityFromDeployments } from "@/lib/data";
import { deploymentKind, resourceState } from "@/lib/status";
import { formatDuration, formatRelativeTime, hostnameFromUrl } from "@/lib/utils";
import { DashboardHero } from "@/components/app/dashboard-hero";
import { LiveOpsStrip } from "@/components/app/live-ops-strip";
import { QuickDeploy } from "@/components/app/quick-deploy";
import { OnboardingChecklist } from "@/components/app/onboarding-checklist";
import { DashboardStats } from "@/components/app/dashboard-stats";
import { DeploymentQuality } from "@/components/app/deployment-quality";
import { DeploymentsChart } from "@/components/app/deployments-chart";
import { DeployStatusBadge, ResourceStatusBadge, StatusDot } from "@/components/app/status-badge";
import { ResourceIcon } from "@/components/app/resource-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/app/empty-state";
import { ErrorNotice } from "@/components/app/error-notice";

export const metadata = { title: "Dashboard" };

const activityIcons = {
  deploy: UploadCloud,
  preview: GitBranch,
  database: Database,
  alert: TriangleAlert,
} as const;

const ACTIVE_DEPLOYMENTS = new Set(["in_progress", "queued", "running"]);

export default async function DashboardPage() {
  const data = await getDashboardData();
  const chart = data.activity.length > 0 ? data.activity : activityFromDeployments(data.deployments);

  const appsRunning = data.applications.filter((app) => resourceState(app.status) === "running").length;
  const dbsRunning = data.databases.filter((db) => resourceState(db.status) === "running").length;
  const servicesRunning = data.services.filter((service) => resourceState(service.status) === "running").length;
  const serversOnline = data.servers.filter((server) => server.is_reachable !== false && resourceState(server.status) !== "stopped").length;
  const deploys24 = chart.reduce((sum, day) => sum + day.deploys, 0);
  const failed24 = chart.reduce((sum, day) => sum + day.failed, 0);
  const successRate = deploys24 > 0 ? Math.round(((deploys24 - failed24) / deploys24) * 100) : null;
  const recent = data.deployments.slice(0, 6);
  const activeDeployment = data.deployments.find((deployment) => ACTIVE_DEPLOYMENTS.has(String(deployment.status))) ?? null;
  const latestDeployment = data.deployments[0] ?? null;

  const activity = data.deployments.slice(0, 5).map((deployment) => ({
    id: deployment.uuid,
    kind: deployment.status === "failed" ? ("alert" as const) : ("deploy" as const),
    text: `${deployment.application_name || "Application"} ${
      deployment.status === "finished"
        ? "deployed to production"
        : deployment.status === "failed"
          ? "failed to deploy"
          : deployment.status === "in_progress"
            ? "is deploying"
            : "queued"
    }`,
    detail: deployment.commit
      ? `${String(deployment.commit).slice(0, 7)}${deployment.duration_seconds ? ` · ${deployment.duration_seconds}s` : ""}`
      : "just now",
    at: deployment.created_at,
  }));

  const queue =
    data.build_queue?.queued ??
    data.deployments.filter((deployment) => deploymentKind(deployment.status) === "queued").length;

  return (
    <div>
      <DashboardHero
        teamName={data.team?.name}
        apps={data.applications.length}
        appsRunning={appsRunning}
        databases={data.databases.length}
        databasesRunning={dbsRunning}
        services={data.services.length}
        servicesRunning={servicesRunning}
        servers={data.servers.length}
        serversOnline={serversOnline}
        activeDeployment={activeDeployment}
        latestDeployment={latestDeployment}
        deploys24={deploys24}
        successRate={successRate}
      />

      <LiveOpsStrip />

      {!data.ok && <ErrorNotice message={data.error} className="mb-5" />}

      <QuickDeploy />

      {data.applications.length === 0 ? (
        <OnboardingChecklist
          completed={{
            project: data.projects.length > 0,
            deploy: data.applications.length > 0,
            database: data.databases.length > 0,
            team: Boolean(data.team),
          }}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <DashboardStats
          apps={data.applications.length}
          appsRunning={appsRunning}
          databases={data.databases.length}
          databasesRunning={dbsRunning}
          services={data.services.length}
          servicesRunning={servicesRunning}
          servers={data.servers.length}
          serversOnline={serversOnline}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <DeploymentsChart data={chart} />
          </CardContent>
        </Card>

        <DeploymentQuality deployments={data.deployments} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent deployments</CardTitle>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                {queue > 0 ? `${queue} queued · builds start automatically` : "Newest builds across the workspace"}
              </p>
            </div>
            <Button asChild variant="ghost" size="xs">
              <Link href="/deployments">
                View all
                <ArrowRight className="size-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-4 pt-1 sm:p-5 sm:pt-1">
            {recent.length === 0 ? (
              <EmptyState
                icon={Rocket}
                title="No deployments yet"
                description="Connect a repository and run your first deploy."
                actionHref="/deploy"
                actionLabel="Deploy an app"
              />
            ) : (
              <div className="divide-y divide-border/60">
                {recent.map((deployment) => (
                  <div key={deployment.uuid} className="group flex items-center gap-3 py-3 first:pt-1">
                    <ResourceIcon type="application" size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={deployment.application_uuid ? `/applications/${deployment.application_uuid}` : "/applications"}
                          className="truncate text-[13.5px] font-medium hover:underline"
                        >
                          {deployment.application_name || "Application"}
                        </Link>
                        {deployment.commit && (
                          <span className="rounded-md border border-border bg-surface-1 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                            {String(deployment.commit).slice(0, 7)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {deployment.commit_message || `${formatRelativeTime(deployment.created_at)} · ${deployment.application_name || "deploy"}`}
                      </p>
                    </div>
                    <div className="hidden text-right text-[11px] text-muted-foreground sm:block">
                      <p>{formatRelativeTime(deployment.created_at)}</p>
                      <p className="font-mono">
                        {deployment.duration_seconds ? `${deployment.duration_seconds}s` : formatDuration(deployment.created_at, deployment.finished_at)}
                      </p>
                    </div>
                    <DeployStatusBadge status={deployment.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-4 text-foreground" />
              Activity
            </CardTitle>
            <Badge variant="outline" className="font-mono text-[10px]">
              recent
            </Badge>
          </CardHeader>
          <CardContent className="flex-1 p-4 pt-1 sm:p-5 sm:pt-1">
            {activity.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <Clock3 className="size-4 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">No recent activity.</p>
              </div>
            ) : (
              <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:h-[calc(100%-16px)] before:w-px before:bg-border">
                {activity.map((item) => {
                  const Icon = activityIcons[item.kind as keyof typeof activityIcons] ?? Activity;
                  return (
                    <li key={item.id} className="relative flex gap-3">
                      <span
                        className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border ${
                          item.kind === "alert"
                            ? "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                            : "border-border bg-card-solid text-foreground"
                        }`}
                      >
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className="text-[13px] font-medium leading-snug text-foreground/90">{item.text}</p>
                        <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground">
                          {item.detail} · {formatRelativeTime(item.at)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Boxes className="size-4 text-foreground" />
              Applications
            </CardTitle>
            <Button asChild variant="ghost" size="xs">
              <Link href="/applications">
                All apps
                <ArrowRight className="size-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-4 pt-1 sm:p-5 sm:pt-1">
            {data.applications.length === 0 ? (
              <EmptyState
                icon={Boxes}
                title="No applications yet"
                description="Deploy your first app from Git, a Dockerfile, or a container image."
                actionHref="/deploy"
                actionLabel="New deploy"
              />
            ) : (
              <div className="space-y-2">
                {data.applications.slice(0, 5).map((app) => (
                  <Link
                    key={app.uuid}
                    href={`/applications/${app.uuid}`}
                    className="group flex items-center gap-3 rounded-xl border border-border bg-surface-1 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:bg-surface-2 active:scale-[0.995]"
                  >
                    <ResourceIcon type="application" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium">{app.name}</p>
                      <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                        {hostnameFromUrl(app.fqdn) || app.git_repository?.replace(/^https?:\/\//, "") || "no domain yet"}
                      </p>
                    </div>
                    <ResourceStatusBadge status={app.status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <Server className="size-4 text-foreground/80" />
              Servers
            </CardTitle>
            <Button asChild variant="ghost" size="xs">
              <Link href="/servers">
                Manage
                <ArrowRight className="size-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5 p-4 pt-1 sm:p-5 sm:pt-1">
            {data.servers.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No servers connected.</p>
            ) : (
              data.servers.slice(0, 4).map((server) => {
                const online = server.is_reachable !== false && resourceState(server.status) !== "stopped";
                return (
                  <Link
                    key={server.uuid}
                    href={`/servers/${server.uuid}`}
                    className="flex items-center gap-3 rounded-xl border border-border bg-surface-1 px-3.5 py-3 transition-colors hover:bg-surface-2"
                  >
                    <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                      <Server className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{server.name}</p>
                      <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                        {server.ip || "managed address"} · {online ? "online" : "unreachable"}
                      </p>
                    </div>
                    <StatusDot tone={online ? "success" : "warning"} pulse={online} />
                  </Link>
                );
              })
            )}
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-[11.5px] text-foreground">
              <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-300" />
              {serversOnline} online · SSL/TLS and routing managed by Space
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="size-4 text-foreground/80" />
              Projects
            </CardTitle>
            <Button asChild variant="ghost" size="xs">
              <Link href="/projects">
                All
                <ArrowRight className="size-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5 p-4 pt-1 sm:p-5 sm:pt-1">
            {data.projects.slice(0, 4).map((project) => (
              <Link
                key={project.uuid}
                href={`/projects/${project.uuid}`}
                className="block rounded-xl border border-border bg-surface-1 px-3.5 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:bg-surface-2 active:scale-[0.995]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-medium">{project.name}</p>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                </div>
                <p className="mt-1 line-clamp-1 text-[11.5px] text-muted-foreground">
                  {project.description || "No description"}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(project.environments ?? []).slice(0, 3).map((environment) => (
                    <span
                      key={environment.uuid || environment.name}
                      className="rounded-md border border-border bg-background/40 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground"
                    >
                      {environment.name}
                    </span>
                  ))}
                </div>
              </Link>
            ))}
            {data.projects.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">No projects yet.</p>
            )}
            {data.services.length > 0 && (
              <Link
                href="/services"
                className="flex items-center justify-between rounded-xl border border-dashed border-border px-3.5 py-2.5 text-[11.5px] text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="size-3" />
                  {data.services.length} service{data.services.length === 1 ? "" : "s"} in this workspace
                </span>
                <ArrowRight className="size-3" />
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
