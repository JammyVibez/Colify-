"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, KeyRound, LayoutGrid, Play, RotateCw, Square, Terminal } from "lucide-react";
import { toast } from "sonner";
import type { EnvVar, Service } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EnvManager } from "./env-manager";
import { LogsPanel } from "./logs-panel";
import { ResourceStatusBadge } from "./status-badge";
import { CopyField } from "./copy-field";
import { formatDateTime, hostnameFromUrl, humanize } from "@/lib/utils";

export type ComponentRow = {
  uuid?: string;
  name?: string;
  human_name?: string;
  image?: string;
  status?: string;
  fqdn?: string;
  [key: string]: unknown;
};

export function ServiceDetail({
  service,
  envs,
  applications,
  databases,
}: {
  service: Service;
  envs: EnvVar[];
  applications: ComponentRow[];
  databases: ComponentRow[];
}) {
  const components = [
    ...applications.map((row) => ({ ...row, kind: "application" })),
    ...databases.map((row) => ({ ...row, kind: "database" })),
  ];
  const [selectedLog, setSelectedLog] = React.useState(
    String(components[0]?.name ?? components[0]?.human_name ?? ""),
  );
  const [acting, setActing] = React.useState<string | null>(null);

  const action = async (verb: "start" | "restart" | "stop") => {
    if (acting) return;
    setActing(verb);
    try {
      const res = await fetch(`/api/coolify/services/${encodeURIComponent(service.uuid)}/${verb}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || `Could not ${verb} the service.`);
      toast.success(`Service ${verb === "stop" ? "stopped" : verb === "start" ? "starting" : "restarting"}`);
    } catch (error) {
      toast.error("Action failed", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setActing(null);
    }
  };

  const domains = components
    .flatMap((component) => String(component.fqdn ?? "").split(","))
    .map((value) => value.trim())
    .filter(Boolean);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <ResourceStatusBadge status={service.status} />
        <Badge variant="outline" className="font-mono text-[10px] uppercase">
          {humanize((service.service_type as string) || service.type || "service")}
        </Badge>
        <span className="font-mono text-[10.5px] text-muted-foreground">{service.uuid}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void action("restart")} disabled={Boolean(acting)}>
            <RotateCw className="size-3.5" />
            {acting === "restart" ? "Restarting…" : "Restart"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void action("start")} disabled={Boolean(acting)}>
            <Play className="size-3.5" />
            Start
          </Button>
          <Button size="sm" variant="outline" onClick={() => void action("stop")} disabled={Boolean(acting)}>
            <Square className="size-3.5" />
            Stop
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <div className="overflow-x-auto no-scrollbar">
          <TabsList className="h-11">
            <TabsTrigger value="overview">
              <LayoutGrid />
              Overview
            </TabsTrigger>
            <TabsTrigger value="environment">
              <KeyRound />
              Environment
              <span className="ml-1 rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[9.5px] text-muted-foreground">
                {envs.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="logs">
              <Terminal />
              Logs
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold tracking-tight">Components</h3>
                <Badge variant="outline">{components.length}</Badge>
              </div>
              <div className="mt-4 space-y-2">
                {components.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                    This service has no components yet.
                  </p>
                ) : (
                  components.map((component) => {
                    const name = String(component.human_name || component.name || "component");
                    const domain = hostnameFromUrl(String(component.fqdn ?? ""));
                    return (
                      <div
                        key={`${component.kind}-${component.uuid ?? name}`}
                        className="flex items-center gap-3 rounded-xl border border-border bg-surface-1 p-3"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card font-mono text-[10px] uppercase text-muted-foreground">
                          {component.kind === "database" ? "DB" : "APP"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-medium">{name}</p>
                          <p className="truncate font-mono text-[10px] text-muted-foreground">
                            {String(component.image ?? component.kind)}
                          </p>
                        </div>
                        {domain ? (
                          <a
                            href={`https://${domain}`}
                            target="_blank"
                            rel="noreferrer"
                            title={domain}
                            className="hidden min-w-0 max-w-[38%] items-center gap-1 truncate text-[11px] text-muted-foreground hover:text-foreground sm:inline-flex"
                          >
                            <span className="truncate">{domain}</span>
                            <ExternalLink className="size-3 shrink-0" />
                          </a>
                        ) : null}
                        <ResourceStatusBadge status={component.status as string | undefined} />
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-[15px] font-semibold tracking-tight">Details</h3>
              <dl className="mt-4 space-y-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="font-mono text-[11px]">
                    {humanize((service.service_type as string) || service.type || "service")}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <dt className="text-muted-foreground">Created</dt>
                  <dd>{formatDateTime(service.created_at)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <dt className="text-muted-foreground">Updated</dt>
                  <dd>{formatDateTime(service.updated_at)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Components</dt>
                  <dd className="tabular-nums">{components.length}</dd>
                </div>
              </dl>

              {domains.length > 0 ? (
                <div className="mt-5 space-y-2">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    Domains
                  </p>
                  {domains.slice(0, 4).map((domain) => (
                    <CopyField key={domain} value={domain} />
                  ))}
                </div>
              ) : null}

              <Button asChild variant="outline" size="sm" className="mt-5 w-full">
                <Link href={`/projects/${String(service.project_uuid ?? "")}`}>Open project</Link>
              </Button>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="environment">
          <div className="rounded-2xl border border-border bg-card p-5">
            <EnvManager
              applicationUuid={service.uuid}
              envs={envs}
              basePath={`services/${encodeURIComponent(service.uuid)}`}
              title="Service environment"
              description={`${envs.length} variables shared by every component of this stack`}
            />
          </div>
        </TabsContent>

        <TabsContent value="logs">
          <div className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight">Component logs</h3>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                  Pick a component to stream its container output.
                </p>
              </div>
              <select
                value={selectedLog}
                onChange={(event) => setSelectedLog(event.target.value)}
                className="h-9 rounded-lg border border-border bg-surface-1 px-3 text-[12px]"
              >
                {components.map((component) => {
                  const name = String(component.name || component.human_name || "component");
                  return (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  );
                })}
              </select>
            </div>
            {selectedLog ? (
              <LogsPanel
                applicationUuid={service.uuid}
                endpoint={`services/${encodeURIComponent(service.uuid)}/logs?sub_service_name=${encodeURIComponent(selectedLog)}`}
              />
            ) : (
              <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                This service has no components to read logs from.
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
