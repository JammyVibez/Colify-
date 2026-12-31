import Link from "next/link";
import { ArrowUpRight, CircleCheckBig, CircleX, Globe2, Server as ServerIcon } from "lucide-react";
import { SummaryStrip } from "@/components/app/summary-strip";
import { getServers } from "@/lib/data";
import { getSession } from "@/lib/session";
import { ErrorNotice } from "@/components/app/error-notice";
import { resourceState } from "@/lib/status";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { ResourceStatusBadge, StatusDot } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { AddCloudServerDialog } from "@/components/app/add-cloud-server-dialog";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Servers" };

export default async function ServersPage() {
  const [{ data: servers, ok, error }, session] = await Promise.all([getServers(), getSession()]);
  const online = servers.filter((s) => s.is_reachable !== false && resourceState(s.status) !== "stopped").length;
  const canManageServers = session.isAdmin;

  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Servers"
        description="Every host Space manages for you. Docker, proxy, and TLS are handled automatically."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="h-8 gap-1.5 px-3 text-xs">
              <span className="size-1.5 rounded-full bg-foreground" />
              {online} of {servers.length} online
            </Badge>
            {canManageServers ? (
              <AddCloudServerDialog />
            ) : (
              <span className="rounded-xl border border-border bg-surface-1 px-3 py-2 text-[11.5px] text-muted-foreground">
                Only workspace admins can add servers
              </span>
            )}
          </div>
        }
      />

      <SummaryStrip
        items={[
          { label: "Servers", value: servers.length, detail: "managed hosts", icon: ServerIcon },
          { label: "Online", value: online, detail: "reachable now", icon: CircleCheckBig, tone: online === servers.length ? "success" : "default" },
          { label: "Offline", value: Math.max(0, servers.length - online), detail: "need a check", icon: CircleX, tone: servers.length - online > 0 ? "danger" : "default" },
          { label: "Edge", value: "TLS", detail: "proxy managed", icon: Globe2 },
        ]}
      />

      {servers.length === 0 ? (
        <EmptyState
          icon={ServerIcon}
          title="No servers connected"
          description="Servers that host your applications and databases appear here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {servers.map((server) => {
            const isOnline =
              server.is_reachable !== false && resourceState(server.status) !== "stopped";
            return (
              <Link
                key={server.uuid}
                href={`/servers/${server.uuid}`}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-surface-1 hover:shadow-[0_24px_60px_-32px_rgba(0,0,0,0.35)]"
              >
                <div className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-primary/10 blur-3xl" />
                <div className="relative flex items-start justify-between gap-3">
                  <span className="flex size-12 items-center justify-center rounded-2xl border border-border bg-surface-2 text-foreground">
                    <ServerIcon className="size-5" />
                  </span>
                  <ArrowUpRight className="size-4 text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </div>
                <div className="relative mt-4 flex items-center gap-2">
                  <h2 className="truncate text-[16px] font-semibold tracking-tight">{server.name}</h2>
                  <StatusDot tone={isOnline ? "success" : "warning"} pulse={isOnline} />
                </div>
                <p className="relative mt-1 line-clamp-1 text-[13px] text-muted-foreground">
                  {server.description || "Managed server"}
                </p>
                <div className="relative mt-4 grid grid-cols-2 gap-2 text-[11.5px]">
                  <div className="rounded-xl border border-border bg-surface-1 px-3 py-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      IP address
                    </p>
                    <p className="mt-0.5 truncate font-mono text-foreground/85">
                      {server.ip || "Managed by Space"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-surface-1 px-3 py-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      SSH
                    </p>
                    <p className="mt-0.5 truncate font-mono text-foreground/85">
                      {server.user && server.ip
                        ? `${server.user}@${server.ip}:${server.port || 22}`
                        : "No direct SSH"}
                    </p>
                  </div>
                </div>
                <div className="relative mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                  <ResourceStatusBadge status={isOnline ? "running" : "stopped"} />
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Globe2 className="size-3" />
                    {formatRelativeTime(server.updated_at ?? server.created_at)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {!ok && <ErrorNotice message={error} className="mt-5" />}
    </div>
  );
}
