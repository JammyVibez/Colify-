import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Boxes, Cpu, Globe2, HardDrive, Server as ServerIcon } from "lucide-react";
import { getServerDetail } from "@/lib/data";
import { ErrorNotice } from "@/components/app/error-notice";
import { resourceKindLabel, resourceState } from "@/lib/status";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { ResourceIcon } from "@/components/app/resource-icon";
import { ResourceStatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LiveMetrics } from "@/components/app/live-metrics";

export const metadata = { title: "Server" };

export default async function ServerDetailPage({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) {
  const { uuid } = await params;
  const { server, resources, ok, error } = await getServerDetail(uuid);
  if (!server && ok) notFound();
  if (!server) {
    return (
      <div>
        <div className="mb-4">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href="/servers">
              <ArrowLeft className="size-3.5" />
              All servers
            </Link>
          </Button>
        </div>
        <ErrorNotice message={error} />
      </div>
    );
  }

  const online = server.is_reachable !== false && resourceState(server.status) !== "stopped";
  const settings = (server.settings ?? {}) as Record<string, unknown>;
  const hasDirectSsh = Boolean(server.user && server.ip);
  const facts = [
    { label: "IP address", value: server.ip || "Managed by Space", icon: Globe2 },
    { label: "SSH user", value: hasDirectSsh ? `${server.user}@${server.ip}` : "No direct SSH", icon: Cpu },
    { label: "Port", value: hasDirectSsh ? String(server.port || 22) : "Managed", icon: HardDrive },
    { label: "Status", value: online ? "Reachable" : "Unreachable", icon: ServerIcon },
  ];

  return (
    <div>
      <div className="mb-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/servers">
            <ArrowLeft className="size-3.5" />
            All servers
          </Link>
        </Button>
      </div>

      <PageHeader
        eyebrow="Server"
        title={server.name}
        description={server.description || "Managed host for Space deployments."}
        actions={
          <>
            <ResourceStatusBadge status={online ? "running" : "stopped"} />
            <Badge variant="outline" className="max-w-full truncate font-mono" title={server.uuid}>
              {server.uuid}
            </Badge>
          </>
        }
      />

      <LiveMetrics
        endpoint={`servers/${encodeURIComponent(server.uuid)}/metrics`}
        title="Server metrics"
        className="mb-4"
      />

      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardContent className="p-5">
            <h2 className="text-[15px] font-semibold tracking-tight">Host details</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {facts.map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-xl border border-border bg-surface-1 p-3.5"
                >
                  <fact.icon className="size-4 text-foreground" />
                  <p className="mt-2.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {fact.label}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[12.5px]">{fact.value}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2 border-t border-border/70 pt-4 text-[12.5px] text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>Proxy and TLS</span>
                <span className="text-foreground/85">Managed by Space</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Metrics</span>
                <span className="text-foreground/85">
                  {settings.is_metrics_enabled === false ? "Off" : "On"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Sentinel</span>
                <span className="text-foreground/85">
                  {settings.is_sentinel_enabled === false ? "Off" : "On"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Last seen</span>
                <span className="text-foreground/85">
                  {formatRelativeTime(server.updated_at ?? server.created_at)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold tracking-tight">Resources on this server</h2>
              <Badge variant="outline">{resources.length}</Badge>
            </div>
            <div className="mt-3 divide-y divide-border/60">
              {resources.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No resources reported for this server.
                </p>
              )}
              {resources.map((resource) => {
                const type = String(resource.type ?? "resource");
                const isApp = type.toLowerCase().includes("application");
                const row = (
                  <div className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-surface-2">
                    <ResourceIcon type={type} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium">{resource.name}</p>
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        {resourceKindLabel(type)}
                      </p>
                    </div>
                    <ResourceStatusBadge status={resource.status} />
                  </div>
                );
                return isApp && resource.uuid ? (
                  <Link key={resource.uuid} href={`/applications/${resource.uuid}`} className="block">
                    {row}
                  </Link>
                ) : (
                  <div key={resource.uuid || resource.name}>{row}</div>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border/70 pt-4">
              <Button asChild variant="secondary" size="sm">
                <Link href="/applications">
                  <Boxes className="size-3.5" />
                  All applications
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/deploy">Deploy here</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {!ok && <ErrorNotice message={error} className="mt-5" />}
    </div>
  );
}
