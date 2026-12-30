"use client";

import * as React from "react";
import { Database as DatabaseIcon, GitBranch, KeyRound, LayoutGrid, Play, RotateCw, ShieldCheck, Square, Terminal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Database, EnvVar } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyField } from "./copy-field";
import { DatabaseBackups } from "./database-backups";
import { EnvManager } from "./env-manager";
import { LogsPanel } from "./logs-panel";
import { ResourceStatusBadge } from "./status-badge";
import { ConfirmAction } from "./confirm-action";
import { formatDateTime, humanize } from "@/lib/utils";

const CONNECTION_FIELDS: Record<string, { key: string; label: string; secret?: boolean }[]> = {
  postgresql: [
    { key: "postgres_user", label: "User" },
    { key: "postgres_password", label: "Password", secret: true },
    { key: "postgres_db", label: "Database" },
  ],
  mysql: [
    { key: "mysql_user", label: "User" },
    { key: "mysql_password", label: "Password", secret: true },
    { key: "mysql_database", label: "Database" },
    { key: "mysql_root_password", label: "Root password", secret: true },
  ],
  mariadb: [
    { key: "mariadb_user", label: "User" },
    { key: "mariadb_password", label: "Password", secret: true },
    { key: "mariadb_database", label: "Database" },
    { key: "mariadb_root_password", label: "Root password", secret: true },
  ],
  mongodb: [
    { key: "mongo_initdb_root_username", label: "User" },
    { key: "mongo_initdb_root_password", label: "Password", secret: true },
    { key: "mongo_initdb_database", label: "Database" },
  ],
  redis: [{ key: "redis_password", label: "Password", secret: true }],
  keydb: [{ key: "keydb_password", label: "Password", secret: true }],
  dragonfly: [{ key: "dragonfly_password", label: "Password", secret: true }],
  clickhouse: [
    { key: "clickhouse_admin_user", label: "User" },
    { key: "clickhouse_admin_password", label: "Password", secret: true },
  ],
};

export function DatabaseDetail({ database, envs }: { database: Database; envs: EnvVar[] }) {
  const type = String(database.database_type ?? database.type ?? "postgresql");
  const [acting, setActing] = React.useState<string | null>(null);
  const [branching, setBranching] = React.useState(false);

  const action = async (verb: "start" | "restart" | "stop") => {
    if (acting) return;
    setActing(verb);
    try {
      const res = await fetch(`/api/coolify/databases/${encodeURIComponent(database.uuid)}/${verb}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || `Could not ${verb} the database.`);
      toast.success(`Database ${verb === "stop" ? "stopped" : verb === "start" ? "starting" : "restarting"}`);
    } catch (error) {
      toast.error("Action failed", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setActing(null);
    }
  };

  const branch = async () => {
    if (branching) return;
    setBranching(true);
    try {
      const res = await fetch(`/api/coolify/space/ops/databases/${encodeURIComponent(database.uuid)}/branch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string; uuid?: string };
      if (!res.ok) throw new Error(data.message || data.error || "Could not branch the database.");
      toast.success("Database branch created", { description: "The clone includes a copy of the data and starts on its own." });
    } catch (error) {
      toast.error("Branch failed", { description: error instanceof Error ? error.message : "Try again." });
    } finally {
      setBranching(false);
    }
  };

  const connectionFields = CONNECTION_FIELDS[type] ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <ResourceStatusBadge status={database.status} />
        <Badge variant="outline" className="font-mono text-[10px] uppercase">
          {humanize(type)}
        </Badge>
        {database.image ? (
          <span className="rounded-md border border-border bg-surface-1 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
            {String(database.image)}
          </span>
        ) : null}
        <span className="font-mono text-[10.5px] text-muted-foreground">{database.uuid}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void branch()} disabled={branching}>
            <GitBranch className="size-3.5" />
            Branch data
          </Button>
          <Button size="sm" variant="outline" onClick={() => void action("restart")} disabled={Boolean(acting)}>
            <RotateCw className="size-3.5" />
            Restart
          </Button>
          <Button size="sm" variant="outline" onClick={() => void action("start")} disabled={Boolean(acting)}>
            <Play className="size-3.5" />
            Start
          </Button>
          <Button size="sm" variant="outline" onClick={() => void action("stop")} disabled={Boolean(acting)}>
            <Square className="size-3.5" />
            Stop
          </Button>
          <ConfirmAction
            endpoint={`databases/${database.uuid}`}
            title={`Delete ${database.name}?`}
            description="This stops the container and deletes its configuration. Volumes are kept unless you delete them separately."
            successTitle="Database deleted"
            confirmLabel="Delete database"
          >
            <Trash2 className="size-3.5" />
            Delete
          </ConfirmAction>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <div className="overflow-x-auto no-scrollbar">
          <TabsList className="h-11">
            <TabsTrigger value="overview">
              <LayoutGrid />
              Overview
            </TabsTrigger>
            <TabsTrigger value="connection">
              <KeyRound />
              Connection
            </TabsTrigger>
            <TabsTrigger value="backups">
              <ShieldCheck />
              Backups
            </TabsTrigger>
            <TabsTrigger value="logs">
              <Terminal />
              Logs
            </TabsTrigger>
            <TabsTrigger value="environment">
              <DatabaseIcon />
              Environment
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview">
          <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-[15px] font-semibold tracking-tight">Details</h3>
              <dl className="mt-4 space-y-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="font-mono text-[11px]">{humanize(type)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <dt className="text-muted-foreground">Image</dt>
                  <dd className="min-w-0 max-w-[60%] break-anywhere text-right font-mono text-[11px]">
                    {String(database.image ?? "—")}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <dt className="text-muted-foreground">Public access</dt>
                  <dd>{database.is_public ? `Port ${String(database.public_port ?? "")}` : "Private network"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
                  <dt className="text-muted-foreground">Created</dt>
                  <dd>{formatDateTime(database.created_at)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Updated</dt>
                  <dd>{formatDateTime(database.updated_at)}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-[15px] font-semibold tracking-tight">Connection URLs</h3>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Copy a URL into your application environment. Values are only visible to your team.
              </p>
              <div className="mt-4 space-y-3">
                <CopyField label="Internal URL" value={database.internal_db_url as string | null} secret />
                <CopyField label="External URL" value={database.external_db_url as string | null} secret />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-border bg-surface-1 p-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">Memory</p>
                  <p className="mt-1 text-sm font-medium">{String(database.limits_memory ?? "unlimited")}</p>
                </div>
                <div className="rounded-xl border border-border bg-surface-1 p-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">CPUs</p>
                  <p className="mt-1 text-sm font-medium">{String(database.limits_cpus ?? "unlimited")}</p>
                </div>
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="connection">
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-[15px] font-semibold tracking-tight">Connection strings</h3>
              <div className="mt-4 space-y-3">
                <CopyField label="Internal URL" value={database.internal_db_url as string | null} secret />
                <CopyField label="External URL" value={database.external_db_url as string | null} secret />
                <CopyField label="Host" value={database.internal_host as string | null} />
                <CopyField label="Port" value={String(database.internal_port ?? database.port ?? "")} />
              </div>
            </section>
            <section className="rounded-2xl border border-border bg-card p-5">
              <h3 className="text-[15px] font-semibold tracking-tight">Credentials</h3>
              <div className="mt-4 space-y-3">
                {connectionFields.length === 0 ? (
                  <p className="text-[12.5px] text-muted-foreground">No separate credentials for this engine.</p>
                ) : (
                  connectionFields.map((field) => (
                    <CopyField
                      key={field.key}
                      label={field.label}
                      value={(database[field.key] as string | null) ?? null}
                      secret={field.secret}
                    />
                  ))
                )}
              </div>
            </section>
          </div>
        </TabsContent>

        <TabsContent value="backups">
          <div className="rounded-2xl border border-border bg-card p-5">
            <DatabaseBackups databaseUuid={database.uuid} />
          </div>
        </TabsContent>

        <TabsContent value="logs">
          <div className="rounded-2xl border border-border bg-card p-5">
            <LogsPanel
              applicationUuid={database.uuid}
              endpoint={`databases/${encodeURIComponent(database.uuid)}/logs`}
            />
          </div>
        </TabsContent>

        <TabsContent value="environment">
          <div className="rounded-2xl border border-border bg-card p-5">
            <EnvManager
              applicationUuid={database.uuid}
              envs={envs}
              basePath={`databases/${encodeURIComponent(database.uuid)}`}
              title="Database environment"
              description={`${envs.length} variables injected into the database container`}
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
