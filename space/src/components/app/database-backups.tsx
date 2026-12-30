"use client";

import * as React from "react";
import { CalendarClock, Loader2, Play, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime, humanize } from "@/lib/utils";

type Execution = {
  uuid?: string;
  status?: string;
  message?: string | null;
  size?: number | null;
  created_at?: string | null;
  finished_at?: string | null;
  [key: string]: unknown;
};

type Backup = {
  uuid: string;
  frequency?: string | null;
  enabled?: boolean;
  save_s3?: boolean;
  executions?: Execution[];
  latest_log?: Execution | null;
  [key: string]: unknown;
};

function executionTone(status?: string | null) {
  if (status === "success") return "success" as const;
  if (status === "failed") return "danger" as const;
  return "outline" as const;
}

export function DatabaseBackups({ databaseUuid }: { databaseUuid: string }) {
  const [backups, setBackups] = React.useState<Backup[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [pending, setPending] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/coolify/databases/${encodeURIComponent(databaseUuid)}/backups`, {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as unknown;
      if (!res.ok) throw new Error("Could not load backups.");
      const list = Array.isArray(data)
        ? data
        : data && typeof data === "object" && Array.isArray((data as { backups?: unknown }).backups)
          ? (data as { backups: Backup[] }).backups
          : data && typeof data === "object" && Array.isArray((data as { data?: unknown }).data)
            ? (data as { data: Backup[] }).data
            : [];
      setBackups(list as Backup[]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load backups.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [databaseUuid]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const run = async (backup: Backup) => {
    setPending(backup.uuid);
    try {
      const res = await fetch(
        `/api/coolify/databases/${encodeURIComponent(databaseUuid)}/backups/${encodeURIComponent(backup.uuid)}/run`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      );
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || "Could not start the backup.");
      toast.success("Backup started", { description: "It appears in the history in a moment." });
      window.setTimeout(() => void load(true), 2500);
    } catch (err) {
      toast.error("Backup failed to start", {
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setPending(null);
    }
  };

  const createSchedule = async () => {
    setPending("create");
    try {
      const res = await fetch(`/api/coolify/databases/${encodeURIComponent(databaseUuid)}/backups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          frequency: "0 2 * * *",
          enabled: true,
          save_s3: false,
          dump_all: true,
          backup_now: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || "Could not create the schedule.");
      toast.success("Daily backup enabled", { description: "The first backup is running now." });
      await load();
    } catch (err) {
      toast.error("Could not enable backups", {
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setPending(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl border border-border bg-surface-1" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <ShieldCheck className="size-4" />
            Backups
          </h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            Scheduled dumps, retention, and restore points for this database.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="size-3.5" />
            Refresh
          </Button>
          {backups.length === 0 ? (
            <Button size="sm" onClick={() => void createSchedule()} disabled={Boolean(pending)}>
              {pending === "create" ? <Loader2 className="size-3.5 animate-spin" /> : <CalendarClock className="size-3.5" />}
              Enable daily backups
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-border bg-surface-1 px-3.5 py-2.5 text-[12.5px] text-muted-foreground">
          {error}
        </div>
      ) : null}

      {backups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center">
          <CalendarClock className="mx-auto size-5 text-muted-foreground/60" />
          <p className="mt-2 text-sm font-medium">No backup schedule yet</p>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            Enable a daily 02:00 backup. You can run an extra backup at any time.
          </p>
        </div>
      ) : (
        backups.map((backup) => {
          const executions = (backup.executions ?? []).slice(0, 6);
          return (
            <div key={backup.uuid} className="rounded-xl border border-border bg-surface-1 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={backup.enabled ? "success" : "outline"}>
                    {backup.enabled ? "Enabled" : "Paused"}
                  </Badge>
                  <span className="font-mono text-[10.5px] text-muted-foreground">
                    {backup.frequency || "manual"}
                  </span>
                  {backup.save_s3 ? <Badge variant="primary">S3</Badge> : null}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void run(backup)}
                  disabled={Boolean(pending)}
                >
                  {pending === backup.uuid ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                  Run now
                </Button>
              </div>

              {executions.length === 0 ? (
                <p className="mt-3 text-[12px] text-muted-foreground">No backup runs yet.</p>
              ) : (
                <div className="mt-3 divide-y divide-border/60 overflow-hidden rounded-lg border border-border">
                  {executions.map((execution, index) => (
                    <div
                      key={execution.uuid ?? index}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11.5px]"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant={executionTone(execution.status)}>
                          {humanize(execution.status || "pending")}
                        </Badge>
                        <span className="text-muted-foreground">
                          {formatDateTime(execution.created_at ?? execution.finished_at)}
                        </span>
                      </div>
                      <span className="max-w-[55%] truncate text-muted-foreground">
                        {execution.message || "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
