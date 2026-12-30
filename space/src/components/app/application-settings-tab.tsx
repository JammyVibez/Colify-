"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Application } from "@/lib/types";
import { ConfirmAction } from "@/components/app/confirm-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function readError(body: Record<string, unknown>, fallback: string) {
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  if (typeof body.error === "string" && body.error.trim()) return body.error;
  const errors = body.errors as Record<string, unknown> | undefined;
  if (errors && typeof errors === "object") {
    const first = Object.values(errors)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return fallback;
}

const buildPacks = ["railpack", "dockerfile", "static", "dockercompose", "android"];

export function ApplicationSettingsTab({ application }: { application: Application }) {
  const router = useRouter();
  const settings = (application.settings ?? {}) as Record<string, unknown>;
  const initial = {
    name: application.name ?? "",
    domains: typeof application.fqdn === "string" ? application.fqdn : "",
    branch: application.git_branch ?? "main",
    buildPack: application.build_pack ?? "railpack",
    installCommand: String(application.install_command ?? ""),
    buildCommand: String(application.build_command ?? ""),
    startCommand: String(application.start_command ?? ""),
    baseDirectory: String(application.base_directory ?? ""),
    publishDirectory: String(application.publish_directory ?? ""),
    healthCheckEnabled: Boolean(application.health_check_enabled ?? false),
    healthCheckPath: String(application.health_check_path ?? "/"),
    autoDeploy: Boolean(application.is_auto_deploy_enabled ?? settings.is_auto_deploy_enabled ?? true),
    forceHttps: Boolean(application.is_force_https_enabled ?? settings.is_force_https_enabled ?? true),
    previewDeployments: Boolean(
      application.is_preview_deployments_enabled ?? settings.is_preview_deployments_enabled ?? false,
    ),
    replicas: String(application.swarm_replicas ?? 1),
  };

  const [name, setName] = React.useState(initial.name);
  const [domains, setDomains] = React.useState(initial.domains);
  const [branch, setBranch] = React.useState(initial.branch);
  const [buildPack, setBuildPack] = React.useState(initial.buildPack);
  const [installCommand, setInstallCommand] = React.useState(initial.installCommand);
  const [buildCommand, setBuildCommand] = React.useState(initial.buildCommand);
  const [startCommand, setStartCommand] = React.useState(initial.startCommand);
  const [baseDirectory, setBaseDirectory] = React.useState(initial.baseDirectory);
  const [publishDirectory, setPublishDirectory] = React.useState(initial.publishDirectory);
  const [healthCheckEnabled, setHealthCheckEnabled] = React.useState(initial.healthCheckEnabled);
  const [healthCheckPath, setHealthCheckPath] = React.useState(initial.healthCheckPath);
  const [autoDeploy, setAutoDeploy] = React.useState(initial.autoDeploy);
  const [forceHttps, setForceHttps] = React.useState(initial.forceHttps);
  const [previewDeployments, setPreviewDeployments] = React.useState(initial.previewDeployments);
  const [replicas, setReplicas] = React.useState(initial.replicas);
  const [saving, setSaving] = React.useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        git_branch: branch.trim() || "main",
        build_pack: buildPack,
        install_command: installCommand.trim(),
        build_command: buildCommand.trim(),
        start_command: startCommand.trim(),
        base_directory: baseDirectory.trim(),
        publish_directory: publishDirectory.trim(),
        health_check_enabled: healthCheckEnabled,
        health_check_path: healthCheckPath.trim() || "/",
        is_auto_deploy_enabled: autoDeploy,
        is_force_https_enabled: forceHttps,
        is_preview_deployments_enabled: previewDeployments,
      };
      const nextDomains = domains.trim();
      if (nextDomains && nextDomains !== initial.domains) {
        payload.domains = nextDomains;
      }

      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(application.uuid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      let body: Record<string, unknown> = {};
      try {
        body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        body = {};
      }
      if (!res.ok) throw new Error(readError(body, "Could not save application settings."));
      if (Number(replicas) !== Number(initial.replicas)) {
        const scale = await fetch(`/api/coolify/space/ops/applications/${encodeURIComponent(application.uuid)}/scale`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ replicas: Math.max(1, Math.min(20, Number(replicas) || 1)) }),
        });
        if (!scale.ok) throw new Error("Settings saved, but the replica count was not.");
      }
      toast.success("Settings saved", { description: "Changes apply on the next deploy." });
      router.refresh();
    } catch (error) {
      toast.error("Settings not saved", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const checkboxes: { label: string; hint: string; checked: boolean; set: (v: boolean) => void }[] = [
    { label: "Auto deploy", hint: "Deploy on every push to the branch.", checked: autoDeploy, set: setAutoDeploy },
    { label: "Force HTTPS", hint: "Redirect HTTP traffic to HTTPS.", checked: forceHttps, set: setForceHttps },
    {
      label: "Preview deployments",
      hint: "Allow preview environments for pull requests.",
      checked: previewDeployments,
      set: setPreviewDeployments,
    },
    {
      label: "Health check",
      hint: "Check the container before traffic switches.",
      checked: healthCheckEnabled,
      set: setHealthCheckEnabled,
    },
  ];

  return (
    <form onSubmit={save} className="rounded-2xl border border-border bg-card p-5 backdrop-blur-xl">
      <h3 className="text-[15px] font-semibold tracking-tight">Application settings</h3>
      <p className="mt-0.5 text-[12.5px] text-muted-foreground">
        Edit the build, domain, and runtime configuration. Save, then deploy to apply changes.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-name">Application name</Label>
          <Input id="app-settings-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-branch">Git branch</Label>
          <Input
            id="app-settings-branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="font-mono text-[13px]"
          />
        </div>
        <div className="min-w-0 space-y-2 sm:col-span-2">
          <Label htmlFor="app-settings-domain">Domains</Label>
          <Input
            id="app-settings-domain"
            value={domains}
            onChange={(e) => setDomains(e.target.value)}
            placeholder="https://app.example.com"
            spellCheck={false}
            className="font-mono text-[13px]"
          />
          <p className="text-[11.5px] text-muted-foreground">
            Separate multiple domains with a comma. Leave the current value to keep it.
          </p>
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-build-pack">Build pack</Label>
          <select
            id="app-settings-build-pack"
            value={buildPack}
            onChange={(e) => setBuildPack(e.target.value)}
            className="h-10 w-full rounded-xl border border-input bg-surface-1 px-3.5 text-sm text-foreground outline-none focus-visible:border-primary/60"
          >
            {buildPacks.map((pack) => (
              <option key={pack} value={pack}>
                {pack}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-install">Install command</Label>
          <Input
            id="app-settings-install"
            value={installCommand}
            onChange={(e) => setInstallCommand(e.target.value)}
            placeholder="npm ci"
            className="font-mono text-[13px]"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-build">Build command</Label>
          <Input
            id="app-settings-build"
            value={buildCommand}
            onChange={(e) => setBuildCommand(e.target.value)}
            placeholder="npm run build"
            className="font-mono text-[13px]"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-start">Start command</Label>
          <Input
            id="app-settings-start"
            value={startCommand}
            onChange={(e) => setStartCommand(e.target.value)}
            placeholder="npm start"
            className="font-mono text-[13px]"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-base">Base directory</Label>
          <Input
            id="app-settings-base"
            value={baseDirectory}
            onChange={(e) => setBaseDirectory(e.target.value)}
            placeholder="/"
            className="font-mono text-[13px]"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-publish">Publish directory</Label>
          <Input
            id="app-settings-publish"
            value={publishDirectory}
            onChange={(e) => setPublishDirectory(e.target.value)}
            placeholder="dist"
            className="font-mono text-[13px]"
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-replicas">Replicas</Label>
          <Input
            id="app-settings-replicas"
            inputMode="numeric"
            value={replicas}
            onChange={(e) => setReplicas(e.target.value)}
            placeholder="1"
          />
          <p className="text-[11px] text-muted-foreground">Run this many copies behind the proxy on Swarm.</p>
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="app-settings-health-path">Health check path</Label>
          <Input
            id="app-settings-health-path"
            value={healthCheckPath}
            onChange={(e) => setHealthCheckPath(e.target.value)}
            placeholder="/"
            className="font-mono text-[13px]"
          />
        </div>
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {checkboxes.map((item) => (
          <label
            key={item.label}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-1 p-3.5"
          >
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => item.set(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-foreground"
            />
            <span className="min-w-0">
              <span className="block text-[13px] font-medium">{item.label}</span>
              <span className="block text-[11.5px] text-muted-foreground">{item.hint}</span>
            </span>
          </label>
        ))}
      </div>

      <Button type="submit" className="mt-5" disabled={saving}>
        {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        Save settings
      </Button>

      <div className="mt-8 rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight text-destructive">Danger zone</h3>
            <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
              Delete this application, stop its container, and remove its configuration and volumes. This
              cannot be undone.
            </p>
          </div>
          <ConfirmAction
            endpoint={`applications/${encodeURIComponent(application.uuid)}`}
            title={`Delete ${application.name}?`}
            description="This stops the application, removes its container, configuration, and volumes, and deletes it from Space. This cannot be undone."
            successTitle={`${application.name} deleted`}
            confirmLabel="Delete application"
            pendingLabel="Deleting application"
            redirectTo="/applications"
            variant="destructive"
          >
            <Trash2 className="size-3.5" />
            Delete application
          </ConfirmAction>
        </div>
      </div>
    </form>
  );
}
