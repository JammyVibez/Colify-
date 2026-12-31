"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Github,
  GitBranch,
  Loader2,
  RefreshCw,
  Save,
  Webhook,
} from "lucide-react";
import { toast } from "sonner";
import type { Application, AutoDeployStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

function initialEnabled(application: Application) {
  const settings = (application.settings ?? {}) as Record<string, unknown>;
  return Boolean(application.is_auto_deploy_enabled ?? settings.is_auto_deploy_enabled ?? false);
}

function readMessage(body: Record<string, unknown>, fallback: string) {
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  if (typeof body.error === "string" && body.error.trim()) return body.error;
  return fallback;
}

export function AutoDeployCard({ application }: { application: Application }) {
  const router = useRouter();
  const [status, setStatus] = React.useState<AutoDeployStatus | null>(null);
  const [branch, setBranch] = React.useState(application.git_branch ?? "main");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [savingBranch, setSavingBranch] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/coolify/space/ops/applications/${encodeURIComponent(application.uuid)}/auto-deploy`,
        { cache: "no-store" },
      );
      const body = (await res.json().catch(() => ({}))) as AutoDeployStatus & {
        message?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(body.error || body.message || "Could not check auto deploy.");
      setStatus(body);
      if (body.branch) setBranch(body.branch);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check auto deploy.");
    } finally {
      setLoading(false);
    }
  }, [application.uuid]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (enabled: boolean) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/coolify/space/ops/applications/${encodeURIComponent(application.uuid)}/auto-deploy`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled }),
        },
      );
      const body = (await res.json().catch(() => ({}))) as AutoDeployStatus & {
        message?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(readMessage(body as Record<string, unknown>, "Could not update auto deploy."));
      setStatus(body);
      if (body.branch) setBranch(body.branch);
      toast.success(enabled ? "Auto deploy enabled" : "Auto deploy paused", {
        description: enabled
          ? `Pushes to ${body.branch ?? branch} can now start a deployment.`
          : "Pushes no longer start a deployment.",
      });
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update auto deploy.";
      setError(message);
      toast.error("Auto deploy not updated", { description: message });
    } finally {
      setSaving(false);
    }
  };

  const saveBranch = async () => {
    const next = branch.trim();
    if (!next || savingBranch) return;
    setSavingBranch(true);
    setError(null);
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(application.uuid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ git_branch: next }),
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(readMessage(body, "Could not change the branch."));
      setStatus((current) =>
        current
          ? {
              ...current,
              branch: next,
              branch_note: `Space deploys pushes to ${next}. Pushes to any other branch are ignored.`,
            }
          : current,
      );
      toast.success(`Now deploying ${next}`, {
        description: "The next push to this branch starts a deployment.",
      });
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not change the branch.";
      setError(message);
      toast.error("Branch not changed", { description: message });
    } finally {
      setSavingBranch(false);
    }
  };

  const enabled = status?.enabled ?? initialEnabled(application);
  const webhook = status?.webhook;
  const repository = status?.repository;
  const githubConnected = status?.github_connected ?? true;
  const providerSupported = status?.provider === "github";
  const canToggle = !loading && !saving && providerSupported && (githubConnected || enabled);
  const branchChanged = Boolean(branch.trim()) && branch.trim() !== (status?.branch ?? application.git_branch);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-1 text-muted-foreground">
            <Webhook className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold tracking-tight">Deploy on push</h3>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              Space deploys a push only when it lands on the branch below.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {saving && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          <Switch
            checked={enabled}
            onCheckedChange={(next) => void toggle(next)}
            disabled={!canToggle}
            aria-label="Deploy on push"
          />
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1.1fr_1fr_0.8fr]">
        <div className="min-w-0 rounded-xl border border-border bg-surface-1 p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Repository
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-[12.5px] font-medium">
            <Github className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{repository || application.git_repository || "Not connected"}</span>
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface-1 p-3">
          <label
            htmlFor="auto-deploy-branch"
            className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground"
          >
            <GitBranch className="size-3" />
            Branch
          </label>
          <div className="mt-1 flex items-center gap-1.5">
            <Input
              id="auto-deploy-branch"
              value={branch}
              onChange={(event) => setBranch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void saveBranch();
                }
              }}
              spellCheck={false}
              disabled={savingBranch || !providerSupported}
              className="h-7 min-w-0 flex-1 px-2 font-mono text-[11.5px]"
            />
            <Button
              type="button"
              size="icon-sm"
              variant={branchChanged ? "default" : "ghost"}
              className="size-7 shrink-0"
              aria-label="Save deploy branch"
              onClick={() => void saveBranch()}
              disabled={!branchChanged || savingBranch}
            >
              {savingBranch ? <Loader2 className="size-3 animate-spin" /> : <Save className="size-3" />}
            </Button>
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-border bg-surface-1 p-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            Webhook
          </p>
          <div className="mt-1">
            {loading ? (
              <span className="text-[12px] text-muted-foreground">Checking...</span>
            ) : webhook?.configured && webhook.active !== false ? (
              <Badge
                variant="outline"
                className="gap-1.5 border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="size-3" />
                Connected
              </Badge>
            ) : githubConnected && providerSupported ? (
              <Badge
                variant="outline"
                className="gap-1.5 border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              >
                <AlertTriangle className="size-3" />
                Not created
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1.5">
                <AlertTriangle className="size-3" />
                Needs GitHub
              </Badge>
            )}
          </div>
        </div>
      </div>

      {status?.branch_note && (
        <p className="mt-3 rounded-xl border border-border bg-surface-1 px-3.5 py-2.5 text-[12px] text-muted-foreground">
          {status.branch_note}
        </p>
      )}

      {(error || status?.message) && (
        <p
          className={cn(
            "mt-3 rounded-xl border px-3.5 py-2.5 text-[12px]",
            error
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-border bg-surface-1 text-muted-foreground",
          )}
        >
          {error || status?.message}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 text-[11.5px] text-muted-foreground">
          {!providerSupported
            ? "Automatic deploy is available for GitHub repositories."
            : !githubConnected
              ? enabled
                ? "Auto deploy is on. Connect GitHub to manage the webhook."
                : "Connect GitHub in Settings, then enable deploy on push."
              : enabled
                ? "The webhook follows the repository. The branch above decides which pushes deploy."
                : "Turn this on to create the webhook and deploy pushes to this branch."}
        </p>
        <div className="flex items-center gap-2">
          {enabled && providerSupported && githubConnected && (!webhook?.configured || webhook.active === false) ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void toggle(true)}
              disabled={saving}
            >
              {saving ? <Loader2 className="size-3 animate-spin" /> : <Webhook className="size-3" />}
              {webhook?.configured ? "Reactivate webhook" : "Create webhook"}
            </Button>
          ) : null}
          {!githubConnected && (
            <Button asChild size="xs" variant="outline">
              <Link href="/settings">
                Connect GitHub
                <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          )}
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={cn("size-3", loading && "animate-spin")} />
            Recheck
          </Button>
        </div>
      </div>
    </section>
  );
}
