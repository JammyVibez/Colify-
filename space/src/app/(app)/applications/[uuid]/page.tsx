import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheckBig, Clock3, ExternalLink, GitBranch, Globe2, KeyRound, Play, RotateCw, Square, Trash2 } from "lucide-react";
import { getApplicationDetail } from "@/lib/data";
import { formatDateTime, formatDuration, hostnameFromUrl } from "@/lib/utils";
import { ApiActionButton } from "@/components/app/api-action-button";
import { DeployButton } from "@/components/app/deploy-button";
import { ConfirmAction } from "@/components/app/confirm-action";
import { OneClickRecovery } from "@/components/app/one-click-recovery";
import { DeploymentRollbackButton } from "@/components/app/deployment-rollback-button";
import { ApplicationTabs } from "@/components/app/application-tabs";
import { ResourceIcon } from "@/components/app/resource-icon";
import { ResourceStatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorNotice } from "@/components/app/error-notice";
import { SummaryStrip } from "@/components/app/summary-strip";
import { resourceState } from "@/lib/status";

export const metadata = { title: "Application" };

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) {
  const { uuid } = await params;
  const detail = await getApplicationDetail(uuid);
  const { application, envs, deployments, ok, error } = detail;
  if (!application && ok) notFound();

  if (!application) {
    return (
      <div>
        <div className="mb-4">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href="/applications">
              <ArrowLeft className="size-3.5" />
              All applications
            </Link>
          </Button>
        </div>
        <ErrorNotice message={error} />
      </div>
    );
  }

  const domain = hostnameFromUrl(application.fqdn);
  const appPath = encodeURIComponent(application.uuid);
  const domains = (application.fqdn ?? "").split(",").filter((value) => value.trim()).length;
  const latest = deployments[0] ?? null;
  const lastDuration = latest
    ? latest.duration_seconds
      ? `${latest.duration_seconds}s`
      : formatDuration(latest.created_at, latest.finished_at)
    : "—";

  return (
    <div>
      <div className="mb-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/applications">
            <ArrowLeft className="size-3.5" />
            All applications
          </Link>
        </Button>
      </div>

      <div className="mb-7 flex min-w-0 flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <ResourceIcon type={application.build_pack === "android" ? "android" : "application"} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <h1 className="min-w-0 break-anywhere text-[26px] font-semibold tracking-[-0.03em] sm:text-[30px]">
                {application.name}
              </h1>
              <ResourceStatusBadge status={application.status} />
              <Badge variant="outline" className="font-mono text-[10.5px] uppercase">
                {application.build_pack || "auto"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {application.description || "Deployed with Space"}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
              {domain && (
                <a
                  href={application.fqdn?.startsWith("http") ? application.fqdn : `https://${domain}`}
                  target="_blank"
                  rel="noreferrer"
                  title={domain}
                  className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-mono text-foreground/80 hover:underline"
                >
                  <span className="truncate">{domain}</span>
                  <ExternalLink className="size-3 shrink-0" />
                </a>
              )}
              {application.git_repository && (
                <span className="flex min-w-0 max-w-full items-center gap-1.5 font-mono">
                  <GitBranch className="size-3 shrink-0" />
                  <span className="min-w-0 break-anywhere">
                    {application.git_branch || "main"} ·{" "}
                    {application.git_repository.replace(/^https?:\/\/(www\.)?/, "")}
                  </span>
                </span>
              )}
              <span className="break-anywhere">
                Updated {formatDateTime(application.updated_at ?? application.created_at)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          {deployments[0]?.status === "failed" ? (
            <OneClickRecovery applicationUuid={application.uuid} label="Recover" />
          ) : (
            <DeploymentRollbackButton applicationUuid={application.uuid} quick />
          )}
          <DeployButton application={application} envs={envs} deployments={deployments} />
          <ApiActionButton
            endpoint={`applications/${appPath}/restart`}
            method="POST"
            body={{}}
            variant="secondary"
            successTitle="Restart requested"
            pendingLabel="Restarting"
          >
            <RotateCw className="size-4" />
            Restart
          </ApiActionButton>
          <ApiActionButton
            endpoint={`applications/${appPath}/start`}
            method="POST"
            body={{}}
            variant="secondary"
            successTitle="Start requested"
            pendingLabel="Starting"
          >
            <Play className="size-4" />
            Start
          </ApiActionButton>
          <ApiActionButton
            endpoint={`applications/${appPath}/stop`}
            method="POST"
            body={{}}
            variant="outline"
            successTitle="Stop requested"
            pendingLabel="Stopping"
          >
            <Square className="size-4" />
            Stop
          </ApiActionButton>
          <ConfirmAction
            endpoint={`applications/${appPath}`}
            title={`Delete ${application.name}?`}
            description="This stops the application, removes its container, configuration, and volumes, and deletes it from Space. This cannot be undone."
            successTitle={`${application.name} deleted`}
            confirmLabel="Delete application"
            pendingLabel="Deleting application"
            redirectTo="/applications"
            variant="ghost"
          >
            <Trash2 className="size-4" />
            Delete
          </ConfirmAction>
        </div>
      </div>

      <SummaryStrip
        items={[
          { label: "Runtime", value: resourceState(application.status) === "running" ? "Live" : "Idle", detail: application.status || "unknown", icon: CircleCheckBig, tone: resourceState(application.status) === "running" ? "success" : "warning" },
          { label: "Last build", value: lastDuration, detail: latest?.commit ? String(latest.commit).slice(0, 7) : "no build yet", icon: Clock3 },
          { label: "Domains", value: domains, detail: domain || "none attached", icon: Globe2 },
          { label: "Variables", value: new Set(envs.map((env) => env.key)).size, detail: "runtime and build", icon: KeyRound },
        ]}
      />

      <ApplicationTabs
        application={application}
        envs={envs}
        deployments={deployments}
      />

      {!ok && <ErrorNotice message={error} className="mt-5" />}
    </div>
  );
}
