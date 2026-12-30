"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { RollbackImage } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

type RollbackResponse = {
  current?: string | null;
  images?: RollbackImage[];
  message?: string;
  error?: string;
};

export function ApplicationRollbackTab({ applicationUuid }: { applicationUuid: string }) {
  const router = useRouter();
  const [images, setImages] = React.useState<RollbackImage[]>([]);
  const [current, setCurrent] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [rolling, setRolling] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(applicationUuid)}/rollback-images`, {
        cache: "no-store",
      });
      const body = (await res.json()) as RollbackResponse;
      if (!res.ok) throw new Error(body.message || body.error || "Could not load rollback images.");
      setImages(Array.isArray(body.images) ? body.images : []);
      setCurrent(body.current ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load rollback images.");
    } finally {
      setLoading(false);
    }
  }, [applicationUuid]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const rollback = async (tag: string) => {
    if (rolling) return;
    setRolling(tag);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(applicationUuid)}/rollback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commit: tag }),
      });
      const body = (await res.json()) as { message?: string; error?: string; deployment_uuid?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Rollback was not queued.");
      toast.success("Rollback queued", {
        description: body.deployment_uuid ? `Deployment ${body.deployment_uuid.slice(0, 8)} is starting.` : tag,
      });
      router.refresh();
    } catch (err) {
      toast.error("Rollback failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setRolling(null);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight">Rollback</h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            Redeploy an earlier built image. The rollback uses the saved image on this application.
          </p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={loading ? "size-3.5 animate-spin" : "size-3.5"} />
          Refresh
        </Button>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-foreground bg-foreground/[0.06] px-3.5 py-3 text-[12.5px]">
          {error}
        </p>
      )}

      {loading && (
        <p className="mt-5 flex items-center gap-2 text-[12.5px] text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Loading previous images...
        </p>
      )}

      {!loading && !error && images.length === 0 && (
        <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-9 text-center text-[12.5px] text-muted-foreground">
          No rollback images yet. Rollback works after at least one successful deploy.
        </p>
      )}

      {!loading && images.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-xl border border-border">
          <div className="hidden grid-cols-[1fr_auto_auto] gap-4 border-b border-border bg-surface-1 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground sm:grid">
            <span>Image tag</span>
            <span>Created</span>
            <span>Action</span>
          </div>
          <div className="divide-y divide-border/60">
            {images.map((image) => {
              const isCurrent = image.is_current || image.tag === current;
              return (
                <div
                  key={image.tag}
                  className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="break-all font-mono text-[12px] font-medium">{image.tag}</p>
                    <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                      {image.source || "local"}
                    </p>
                  </div>
                  <span className="text-[11.5px] text-muted-foreground">
                    {image.created_at ? formatDateTime(image.created_at) : "—"}
                  </span>
                  {isCurrent ? (
                    <Badge variant="outline">Current</Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void rollback(image.tag)}
                      disabled={rolling !== null}
                    >
                      {rolling === image.tag ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="size-3.5" />
                      )}
                      Roll back
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
