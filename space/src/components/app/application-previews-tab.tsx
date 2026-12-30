"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, GitPullRequest, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Application, ApplicationPreview } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export function ApplicationPreviewsTab({ application }: { application: Application }) {
  const router = useRouter();
  const settings = (application.settings ?? {}) as Record<string, unknown>;
  const [enabled, setEnabled] = React.useState(
    Boolean(application.is_preview_deployments_enabled ?? settings.is_preview_deployments_enabled ?? false),
  );
  const [toggling, setToggling] = React.useState(false);
  const [previews, setPreviews] = React.useState<ApplicationPreview[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [prId, setPrId] = React.useState("");
  const [prUrl, setPrUrl] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [deleting, setDeleting] = React.useState<number | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(application.uuid)}/previews`, {
        cache: "no-store",
      });
      const body = (await res.json()) as ApplicationPreview[] | { message?: string; error?: string };
      if (!res.ok) {
        const err = body as { message?: string; error?: string };
        throw new Error(err.message || err.error || "Could not load preview deployments.");
      }
      setPreviews(Array.isArray(body) ? body : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load preview deployments.");
    } finally {
      setLoading(false);
    }
  }, [application.uuid]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const toggleEnabled = async (next: boolean) => {
    if (toggling) return;
    setToggling(true);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(application.uuid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_preview_deployments_enabled: next }),
      });
      const body = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not update preview settings.");
      setEnabled(next);
      toast.success(next ? "Preview deployments enabled" : "Preview deployments disabled");
      router.refresh();
    } catch (err) {
      toast.error("Preview setting failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setToggling(false);
    }
  };

  const createPreview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creating) return;
    const id = Number(prId);
    if (!Number.isInteger(id) || id <= 0) {
      toast.error("Enter a valid pull request number");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(application.uuid)}/previews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pull_request_id: id,
          pull_request_html_url: prUrl.trim() || undefined,
          git_type: "github",
        }),
      });
      const body = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not create the preview deployment.");
      setPrId("");
      setPrUrl("");
      toast.success("Preview deployment queued");
      await load();
      router.refresh();
    } catch (err) {
      toast.error("Preview failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setCreating(false);
    }
  };

  const removePreview = async (pullRequestId: number) => {
    if (deleting !== null) return;
    setDeleting(pullRequestId);
    try {
      const res = await fetch(
        `/api/coolify/applications/${encodeURIComponent(application.uuid)}/previews/${pullRequestId}`,
        { method: "DELETE" },
      );
      const body = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not delete the preview.");
      toast.success("Preview deleted");
      await load();
      router.refresh();
    } catch (err) {
      toast.error("Delete failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight">Preview deployments</h3>
            <p className="mt-0.5 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
              Preview deployments run a pull request on its own URL before it merges. Enable previews, then open a
              preview for a pull request number.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-1 px-3.5 py-2.5 text-[12.5px] font-medium">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => void toggleEnabled(e.target.checked)}
              disabled={toggling}
              className="size-4 accent-foreground"
            />
            {toggling ? "Saving..." : enabled ? "Previews enabled" : "Previews disabled"}
          </label>
        </div>

        <form onSubmit={createPreview} className="mt-5 grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="preview-pr-id">Pull request number</Label>
            <Input
              id="preview-pr-id"
              value={prId}
              onChange={(e) => setPrId(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="42"
              inputMode="numeric"
            />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="preview-pr-url">Pull request URL (optional)</Label>
            <Input
              id="preview-pr-url"
              value={prUrl}
              onChange={(e) => setPrUrl(e.target.value)}
              placeholder="https://github.com/owner/repo/pull/42"
              spellCheck={false}
              className="font-mono text-[13px]"
            />
          </div>
          <Button type="submit" disabled={creating || !enabled || !prId.trim()}>
            {creating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Open preview
          </Button>
        </form>
        {!enabled && (
          <p className="mt-2 text-[11.5px] text-muted-foreground">Enable preview deployments first to open a preview.</p>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
        <div className="flex items-center justify-between border-b border-border/70 px-5 py-3">
          <p className="text-[13px] font-semibold">Active previews</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={loading ? "size-3.5 animate-spin" : "size-3.5"} />
            Refresh
          </Button>
        </div>

        {error && <p className="px-5 py-6 text-[12.5px]">{error}</p>}
        {loading && (
          <p className="flex items-center gap-2 px-5 py-6 text-[12.5px] text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Loading previews...
          </p>
        )}
        {!loading && !error && previews.length === 0 && (
          <div className="flex flex-col items-center px-5 py-10 text-center">
            <GitPullRequest className="size-5 text-muted-foreground/60" />
            <p className="mt-2 text-[12.5px] text-muted-foreground">No preview deployments yet.</p>
          </div>
        )}
        {!loading && previews.length > 0 && (
          <div className="divide-y divide-border/60">
            {previews.map((preview) => (
              <div key={preview.uuid} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-[12.5px] font-medium">PR #{preview.pull_request_id}</p>
                    <Badge variant="outline" className="capitalize">
                      {preview.status || "queued"}
                    </Badge>
                  </div>
                  {preview.fqdn && (
                    <a
                      href={preview.fqdn.startsWith("http") ? preview.fqdn : `https://${preview.fqdn}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex max-w-full items-center gap-1 break-all font-mono text-[11.5px] text-foreground/80 hover:underline"
                    >
                      {preview.fqdn.replace(/^https?:\/\//, "")}
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  )}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void removePreview(preview.pull_request_id)}
                  disabled={deleting !== null}
                >
                  {deleting === preview.pull_request_id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="size-3.5" />
                  )}
                  Delete
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
