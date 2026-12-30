"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type RollbackImage = {
  tag: string;
  created_at?: string | null;
  is_current: boolean;
  source: string;
};

export function DeploymentRollbackButton({
  applicationUuid,
  compact = false,
  quick = false,
}: {
  applicationUuid: string;
  compact?: boolean;
  quick?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [deploying, setDeploying] = React.useState<string | null>(null);
  const [images, setImages] = React.useState<RollbackImage[]>([]);

  async function load() {
    setOpen(true);
    setLoading(true);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(applicationUuid)}/rollback-images`, {
        cache: "no-store",
      });
      const body = (await res.json()) as { images?: RollbackImage[]; current?: string | null; message?: string };
      if (!res.ok) throw new Error(body.message || "Could not load rollback images.");
      setImages((body.images ?? []).filter((image) => !image.is_current));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load rollback images.");
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }

  async function quickRollback() {
    setLoading(true);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(applicationUuid)}/rollback-images`, {
        cache: "no-store",
      });
      const body = (await res.json()) as { images?: RollbackImage[]; message?: string };
      if (!res.ok) throw new Error(body.message || "Could not load rollback images.");
      const previous = (body.images ?? []).find((image) => !image.is_current);
      if (!previous) throw new Error("No earlier release is available yet.");
      await rollback(previous.tag);
    } catch (err) {
      toast.error("Rollback failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setLoading(false);
    }
  }

  async function rollback(tag: string) {
    setDeploying(tag);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(applicationUuid)}/rollback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commit: tag }),
      });
      const body = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.error || body.message || "Could not queue the rollback.");
      toast.success("Rollback queued");
      setOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not queue the rollback.");
    } finally {
      setDeploying(null);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size={compact ? "icon" : "xs"}
        onClick={() => (quick ? void quickRollback() : void load())}
        disabled={loading}
        title={quick ? "Roll back to the previous release" : "Choose a release to roll back to"}
      >
        {loading && quick ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
        {compact ? null : quick ? "Roll back" : "Rollback"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Roll back this application</DialogTitle>
            <DialogDescription>Pick a previous image. Space deploys it without rebuilding.</DialogDescription>
          </DialogHeader>
          {loading ? (
            <div className="flex items-center gap-2 py-8 text-[13px] text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Reading previous images...
            </div>
          ) : images.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              No earlier image is available yet. Deploy another version first.
            </p>
          ) : (
            <div className="max-h-80 divide-y divide-border/60 overflow-auto rounded-xl border border-border">
              {images.slice(0, 20).map((image) => (
                <div key={image.tag} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[11.5px]">{image.tag}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {image.created_at || image.source}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[9.5px]">{image.source}</Badge>
                  <Button
                    size="xs"
                    variant={image.tag === images[0]?.tag ? "default" : "outline"}
                    disabled={deploying !== null}
                    onClick={() => void rollback(image.tag)}
                  >
                    {deploying === image.tag ? <Loader2 className="size-3 animate-spin" /> : null}
                    Deploy
                  </Button>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
