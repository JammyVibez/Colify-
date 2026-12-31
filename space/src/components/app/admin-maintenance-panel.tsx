"use client";

import * as React from "react";
import {
  Database,
  Eraser,
  HardDrive,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmAction } from "@/components/app/confirm-action";
import { cn } from "@/lib/utils";

type MaintenanceStatus = {
  server: {
    uuid: string;
    name: string;
    disk_usage: string | number | null;
  } | null;
  storage: {
    cache_bytes: number;
    view_bytes: number;
    log_bytes: number;
  };
  generated_at: string;
};

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** exponent).toFixed(exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

async function readJson(res: Response) {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function apiError(body: Record<string, unknown>, fallback: string) {
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  if (typeof body.error === "string" && body.error.trim()) return body.error;
  return fallback;
}

export function AdminMaintenancePanel() {
  const [status, setStatus] = React.useState<MaintenanceStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [pending, setPending] = React.useState<"cache" | "logs" | "docker" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/coolify/admin/maintenance", { cache: "no-store" });
      const body = await readJson(res);
      if (!res.ok) throw new Error(apiError(body, "Could not read the server status."));
      setStatus(body as unknown as MaintenanceStatus);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the server status.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (action: "cache" | "logs" | "docker", path: string, body?: Record<string, unknown>) => {
    if (pending) return;
    setPending(action);
    try {
      const res = await fetch(`/api/coolify/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const payload = await readJson(res);
      if (!res.ok) throw new Error(apiError(payload, "The cleanup did not start."));
      toast.success(String(payload.message || "Cleanup queued."), {
        description:
          typeof payload.freed_bytes === "number" && payload.freed_bytes > 0
            ? `${formatBytes(payload.freed_bytes)} freed.`
            : undefined,
      });
      await load();
    } catch (err) {
      toast.error("Cleanup failed", {
        description: err instanceof Error ? err.message : "Try again.",
      });
    } finally {
      setPending(null);
    }
  };

  const diskUsage = (() => {
    const raw = status?.server?.disk_usage;
    if (raw === null || raw === undefined || raw === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : null;
  })();

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
              <HardDrive className="size-4" />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">Storage & maintenance</h2>
              <p className="text-[12px] text-muted-foreground">
                Free disk space and clean up the platform server.
              </p>
            </div>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Refresh
          </Button>
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-muted-foreground">
            {error}
          </div>
        ) : (
          <>
            <div className="mt-4 rounded-xl border border-border bg-surface-1 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[12px] text-muted-foreground">Platform disk</p>
                  <p className="mt-0.5 text-[22px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                    {diskUsage === null ? "—" : `${Math.round(diskUsage)}%`}
                  </p>
                </div>
                <Badge variant={diskUsage !== null && diskUsage >= 85 ? "danger" : "outline"}>
                  {status?.server?.name ?? "Space Cloud"}
                </Badge>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    diskUsage !== null && diskUsage >= 85
                      ? "bg-destructive"
                      : diskUsage !== null && diskUsage >= 70
                        ? "bg-warning"
                        : "bg-cosmic",
                  )}
                  style={{ width: `${diskUsage ?? 0}%` }}
                />
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {[
                { label: "Cache", value: status?.storage.cache_bytes ?? 0, icon: Sparkles },
                { label: "Compiled views", value: status?.storage.view_bytes ?? 0, icon: Database },
                { label: "Logs", value: status?.storage.log_bytes ?? 0, icon: Trash2 },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-border bg-surface-1 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <item.icon className="size-3.5" />
                    {item.label}
                  </div>
                  <p className="mt-1 font-mono text-[14px] font-medium tabular-nums">{formatBytes(item.value)}</p>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={Boolean(pending)}
            onClick={() => void runAction("cache", "admin/maintenance/cache")}
          >
            {pending === "cache" ? <Loader2 className="size-3.5 animate-spin" /> : <Eraser className="size-3.5" />}
            Clear cache
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={Boolean(pending)}
            onClick={() => void runAction("logs", "admin/maintenance/logs")}
          >
            {pending === "logs" ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
            Clear logs
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={Boolean(pending)}
            onClick={() =>
              void runAction("docker", "admin/maintenance/docker", {
                delete_unused_networks: true,
              })
            }
          >
            {pending === "docker" ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            Prune Docker
          </Button>
          <ConfirmAction
            endpoint="admin/maintenance/docker"
            method="POST"
            title="Delete unused Docker volumes too?"
            description="This removes every Docker volume that no running container uses. App volumes and databases that are still in use stay. Stop anything you want to keep before continuing."
            successTitle="Deep Docker cleanup queued"
            confirmLabel="Delete unused volumes"
            pendingLabel="Queuing cleanup"
            variant="outline"
            size="sm"
            body={{ delete_unused_networks: true, delete_unused_volumes: true }}
          >
            <Trash2 className="size-3.5" />
            Deep clean
          </ConfirmAction>
        </div>
      </CardContent>
    </Card>
  );
}
