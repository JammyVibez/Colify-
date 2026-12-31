"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Rocket,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import type { Application, DeploymentRecord, EnvVar } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type CheckStatus = "pass" | "warn" | "fail";
type PreflightCheck = { id: string; label: string; status: CheckStatus; detail: string };

const ACTIVE_STATUSES = new Set(["queued", "in_progress", "running"]);

function buildChecks(application: Application, envs: EnvVar[], deployments: DeploymentRecord[]): PreflightCheck[] {
  const hasGit = Boolean(application.git_repository);
  const hasImage = Boolean(application.docker_registry_image_name);
  const invalidEnvs = envs.filter((env) => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(env.key));
  const activeDeployment = deployments.find((deployment) => ACTIVE_STATUSES.has(String(deployment.status)));
  const serverStatus = String(application.server_status ?? "").toLowerCase();
  const serverUnreachable = /unreachable|not reachable/.test(serverStatus);

  return [
    {
      id: "source",
      label: "Source",
      status: hasGit || hasImage ? "pass" : "fail",
      detail: hasGit
        ? String(application.git_repository)
        : hasImage
          ? String(application.docker_registry_image_name)
          : "No Git repository or Docker image is configured.",
    },
    {
      id: "branch",
      label: "Branch",
      status: hasGit && !application.git_branch ? "fail" : "pass",
      detail: hasGit
        ? application.git_branch
          ? `Deploys ${application.git_branch}`
          : "Choose a branch before deploying."
        : "Docker image deployments do not need a branch.",
    },
    {
      id: "server",
      label: "Server",
      status: serverUnreachable ? "fail" : serverStatus ? "pass" : "warn",
      detail: serverUnreachable
        ? "The target server is unreachable."
        : serverStatus
          ? `Target is ${serverStatus}.`
          : "Server health has not been reported yet.",
    },
    {
      id: "build",
      label: "Build pack",
      status: application.build_pack || hasImage ? "pass" : "fail",
      detail: application.build_pack || (hasImage ? "dockerimage" : "No build pack selected."),
    },
    {
      id: "env",
      label: "Environment",
      status: invalidEnvs.length > 0 ? "fail" : "pass",
      detail:
        invalidEnvs.length > 0
          ? `${invalidEnvs.length} variable${invalidEnvs.length === 1 ? " has" : "s have"} an invalid key.`
          : `${envs.length} variable${envs.length === 1 ? "" : "s"} ready.`,
    },
    {
      id: "queue",
      label: "Deployment queue",
      status: activeDeployment ? "warn" : "pass",
      detail: activeDeployment
        ? `A deployment is already ${String(activeDeployment.status)}.`
        : "No deployment is queued or running for this app.",
    },
  ];
}

export function DeployButton({
  application,
  envs,
  deployments,
}: {
  application: Application;
  envs: EnvVar[];
  deployments: DeploymentRecord[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [useCache, setUseCache] = React.useState(true);
  const [cancelQueued, setCancelQueued] = React.useState(true);
  const checks = React.useMemo(
    () => buildChecks(application, envs, deployments),
    [application, envs, deployments],
  );
  const ready = checks.every((check) => check.status !== "fail");

  const deploy = async () => {
    if (pending || !ready) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/coolify/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uuid: application.uuid,
          force: !useCache,
          cancel_previous: cancelQueued ? "queued" : "none",
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        deployments?: Array<{ deployment_uuid?: string; message?: string }>;
      };
      if (!res.ok) {
        throw new Error(
          body.error ||
            body.message ||
            body.deployments?.[0]?.message ||
            "The deployment could not be queued.",
        );
      }

      const deploymentUuid = body.deployments?.[0]?.deployment_uuid;
      toast.success(`Deploy queued for ${application.name}`, {
        description: deploymentUuid
          ? `Build ${deploymentUuid.slice(0, 8)} is in the queue. Open Deployments to follow the logs.`
          : "Open Deployments to follow the build.",
      });
      setOpen(false);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "The deployment could not be queued.";
      setError(message);
      toast.error("Deploy not queued", { description: message });
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Rocket className="size-4" />
        Deploy now
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Deploy {application.name}</DialogTitle>
            <DialogDescription>
              Space checks the app first, then queues the build. Cached layers are reused when they match.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-border bg-surface-1 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Zap className="size-4 text-primary" />
                <p className="text-[13px] font-medium">Preflight checks</p>
              </div>
              <span
                className={cn(
                  "rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider",
                  ready
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-destructive/30 bg-destructive/10 text-destructive",
                )}
              >
                {ready ? "Ready" : "Needs attention"}
              </span>
            </div>

            <ul className="mt-3 grid gap-1.5">
              {checks.map((check) => {
                const Icon =
                  check.status === "pass" ? CheckCircle2 : check.status === "warn" ? AlertTriangle : XCircle;
                return (
                  <li key={check.id} className="flex items-start gap-2 text-[12px]">
                    <Icon
                      className={cn(
                        "mt-0.5 size-3.5 shrink-0",
                        check.status === "pass"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : check.status === "warn"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-destructive",
                      )}
                    />
                    <span className="min-w-0">
                      <span className="font-medium">{check.label}</span>
                      <span className="text-muted-foreground"> — {check.detail}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="grid gap-2.5">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-3.5">
              <span className="min-w-0">
                <span className="block text-[13px] font-medium">Reuse build cache</span>
                <span className="mt-0.5 block text-[11.5px] text-muted-foreground">
                  Reuse unchanged Docker layers instead of a clean rebuild.
                </span>
              </span>
              <Switch checked={useCache} onCheckedChange={setUseCache} aria-label="Reuse build cache" />
            </div>
            <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-3.5">
              <span className="min-w-0">
                <span className="block text-[13px] font-medium">Cancel stale queued deploys</span>
                <span className="mt-0.5 block text-[11.5px] text-muted-foreground">
                  Drop older queued builds so this one starts sooner.
                </span>
              </span>
              <Switch
                checked={cancelQueued}
                onCheckedChange={setCancelQueued}
                aria-label="Cancel stale queued deploys"
              />
            </div>
          </div>

          <p className="text-[11.5px] text-muted-foreground">
            BuildKit pulls image layers in parallel. Turning cache off runs a clean rebuild.
          </p>

          {error && (
            <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-[12.5px] text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={() => void deploy()} disabled={pending || !ready}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />}
              {pending ? "Queuing deploy" : "Start deployment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
