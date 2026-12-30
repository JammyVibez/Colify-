"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Database, ExternalLink, GitBranch, GitPullRequest, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Application, ApplicationPreview } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { CopyField } from "./copy-field";
import { useSpaceLive } from "@/lib/use-space-live";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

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
  const [pulls, setPulls] = React.useState<{ number: number; title?: string | null; html_url?: string | null; author?: string | null; head_ref?: string | null; draft?: boolean }[]>([]);
  const [loadingPulls, setLoadingPulls] = React.useState(false);
  const [pullsError, setPullsError] = React.useState<string | null>(null);
  const [dataPreview, setDataPreview] = React.useState<ApplicationPreview | null>(null);
  const [databases, setDatabases] = React.useState<{ uuid: string; name: string; database_type?: string | null }[]>([]);
  const [dataDatabase, setDataDatabase] = React.useState("");
  const [dataEnvKey, setDataEnvKey] = React.useState("DATABASE_URL");
  const [dataClone, setDataClone] = React.useState(true);
  const [loadingData, setLoadingData] = React.useState(false);
  const [applyingData, setApplyingData] = React.useState(false);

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

  const { snapshot } = useSpaceLive();
  React.useEffect(() => {
    if (!snapshot) return;
    const live = snapshot.previews?.filter((item) => item.application_uuid === application.uuid) ?? [];
    if (live.length === 0) return;
    setPreviews((current) =>
      current.map((preview) => {
        const update = live.find((item) => item.uuid === preview.uuid);
        return update
          ? { ...preview, status: update.status ?? preview.status, fqdn: update.fqdn ?? preview.fqdn }
          : preview;
      }),
    );
  }, [snapshot, application.uuid]);

  React.useEffect(() => {
    const repository = application.git_repository ?? "";
    const repo =
      repository.match(/github\.com[/:]([^/]+)\/([^/.]+)/) ??
      repository.match(/^([\w.-]+)\/([\w.-]+)$/);
    if (!repo) return;
    let cancelled = false;
    setLoadingPulls(true);
    fetch(`/api/coolify/space/github/repositories/${repo[1]}/${repo[2]}/pulls`, { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as { pulls?: typeof pulls; message?: string };
        if (!res.ok) throw new Error(body.message || "Could not load pull requests.");
        if (!cancelled) {
          setPulls(Array.isArray(body.pulls) ? body.pulls : []);
          setPullsError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setPullsError(err instanceof Error ? err.message : "Could not load pull requests.");
      })
      .finally(() => {
        if (!cancelled) setLoadingPulls(false);
      });
    return () => {
      cancelled = true;
    };
  }, [application.git_repository]);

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
          git_type: String(application.git_type ?? "github"),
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

  const openData = async (preview: ApplicationPreview) => {
    setDataPreview(preview);
    setDataEnvKey("DATABASE_URL");
    setDataClone(true);
    setLoadingData(true);
    try {
      const res = await fetch("/api/coolify/databases", { cache: "no-store" });
      const body = (await res.json()) as
        | { uuid: string; name: string; database_type?: string | null }[]
        | { data?: { uuid: string; name: string; database_type?: string | null }[]; message?: string };
      if (!res.ok) throw new Error((body as { message?: string }).message || "Could not load databases.");
      const list = Array.isArray(body) ? body : body.data ?? [];
      setDatabases(list);
      setDataDatabase(list[0]?.uuid ?? "");
    } catch (err) {
      toast.error("Could not load databases", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setLoadingData(false);
    }
  };

  const applyData = async () => {
    if (!dataPreview || !dataDatabase || applyingData) return;
    setApplyingData(true);
    try {
      const res = await fetch(
        `/api/coolify/space/ops/applications/${encodeURIComponent(application.uuid)}/previews/${dataPreview.pull_request_id}/data`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            database_uuid: dataDatabase,
            env_key: dataEnvKey.trim(),
            clone_data: dataClone,
            redeploy: true,
          }),
        },
      );
      const body = (await res.json()) as { message?: string; error?: string; env_key?: string; database_uuid?: string };
      if (!res.ok) throw new Error(body.error || body.message || "Could not attach data to the preview.");
      toast.success("Preview now uses real data", {
        description: `${body.env_key ?? dataEnvKey} points at the cloned database. The preview redeploy is queued.`,
      });
      setDataPreview(null);
      await load();
      router.refresh();
    } catch (err) {
      toast.error("Preview data failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setApplyingData(false);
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

        {application.git_repository ? (
          <div className="mt-4 rounded-xl border border-border bg-surface-1">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <p className="flex items-center gap-2 text-[12px] font-medium">
                <GitBranch className="size-3.5 text-muted-foreground" />
                Open pull requests
              </p>
              {loadingPulls ? (
                <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
              ) : (
                <span className="font-mono text-[10px] text-muted-foreground">{pulls.length}</span>
              )}
            </div>
            {pullsError ? (
              <p className="border-t border-border/60 px-3.5 py-3 text-[11.5px] text-muted-foreground">
                {pullsError} Connect GitHub in Settings to pick pull requests here.
              </p>
            ) : !loadingPulls && pulls.length === 0 ? (
              <p className="border-t border-border/60 px-3.5 py-3 text-[11.5px] text-muted-foreground">
                No open pull requests.
              </p>
            ) : (
              <div className="max-h-56 divide-y divide-border/60 overflow-y-auto border-t border-border/60">
                {pulls.map((pull) => (
                  <button
                    key={pull.number}
                    type="button"
                    onClick={() => {
                      setPrId(String(pull.number));
                      setPrUrl(pull.html_url ?? "");
                    }}
                    className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-accent/60"
                  >
                    <span className="font-mono text-[11px] text-muted-foreground">#{pull.number}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium">{pull.title || "Untitled pull request"}</p>
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        {pull.head_ref || "branch"} · {pull.author || "unknown"}
                        {pull.draft ? " · draft" : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                      use
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : null}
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
                    <CopyField value={preview.fqdn.replace(/^https?:\/\//, "")} className="mt-1.5 max-w-sm" />
                  )}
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
                  variant="secondary"
                  size="sm"
                  onClick={() => void openData(preview)}
                >
                  <Database className="size-3.5" />
                  Use real data
                </Button>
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

      <Dialog open={dataPreview !== null} onOpenChange={(open) => !open && setDataPreview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Give this preview real data</DialogTitle>
            <DialogDescription>
              Space clones the database, points {dataEnvKey || "the preview"} at the clone, and redeploys preview #
              {dataPreview?.pull_request_id}.
            </DialogDescription>
          </DialogHeader>

          {loadingData ? (
            <div className="flex items-center gap-2 py-8 text-[13px] text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Loading databases...
            </div>
          ) : databases.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-[12.5px] text-muted-foreground">
              No databases in this workspace yet. Create one first, then come back.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="preview-data-database">Source database</Label>
                <select
                  id="preview-data-database"
                  value={dataDatabase}
                  onChange={(event) => setDataDatabase(event.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-[13px]"
                >
                  {databases.map((database) => (
                    <option key={database.uuid} value={database.uuid}>
                      {database.name} {database.database_type ? `(${database.database_type})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="preview-data-env">Environment variable</Label>
                <Input
                  id="preview-data-env"
                  value={dataEnvKey}
                  onChange={(event) => setDataEnvKey(event.target.value)}
                  placeholder="DATABASE_URL"
                  spellCheck={false}
                  className="font-mono text-[13px]"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface-1 px-3.5 py-3 text-[12.5px]">
                <input
                  type="checkbox"
                  checked={dataClone}
                  onChange={(event) => setDataClone(event.target.checked)}
                  className="mt-0.5 size-4 accent-foreground"
                />
                <span>
                  <span className="font-medium">Clone the data too</span>
                  <span className="mt-0.5 block text-[11.5px] text-muted-foreground">
                    Without this the preview gets an empty database with the same schema. Cloning briefly stops the
                    source database while its volume is copied.
                  </span>
                </span>
              </label>
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDataPreview(null)}>
              Cancel
            </Button>
            <Button onClick={() => void applyData()} disabled={!dataDatabase || applyingData || loadingData}>
              {applyingData ? <Loader2 className="size-3.5 animate-spin" /> : <Database className="size-3.5" />}
              Clone and redeploy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
