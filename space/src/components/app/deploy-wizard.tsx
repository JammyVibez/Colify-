"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Boxes,
  Check,
  ChevronDown,
  CircleAlert,
  Container,
  GitBranch,
  Globe,
  Layers,
  Loader2,
  Lock,
  Rocket,
  Server,
  SlidersHorizontal,
  Smartphone,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { GithubRepoPicker, type BuildDetection, type PickedRepo } from "@/components/app/github-repo-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SpaceMark } from "@/components/logo";
import type { PlanId, Project, Server as PlatformServer } from "@/lib/types";
import { resourceState } from "@/lib/status";
import { cn } from "@/lib/utils";

type BuildPack = "railpack" | "dockerfile" | "static" | "dockercompose" | "android";

const buildPacks: {
  id: BuildPack;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  recommended?: boolean;
  pro?: boolean;
}[] = [
  {
    id: "railpack",
    label: "Auto-detect",
    description: "Railpack builds your app with zero config.",
    icon: Boxes,
    recommended: true,
  },
  {
    id: "dockerfile",
    label: "Dockerfile",
    description: "Use the Dockerfile in your repository.",
    icon: Container,
    pro: true,
  },
  {
    id: "static",
    label: "Static site",
    description: "HTML, CSS, and JS served as static files.",
    icon: Globe,
  },
  {
    id: "dockercompose",
    label: "Docker Compose",
    description: "Ship a multi-container stack.",
    icon: Layers,
    pro: true,
  },
  {
    id: "android",
    label: "Android",
    description: "Build an APK and unit-test report with the Android SDK.",
    icon: Smartphone,
    pro: true,
  },
];

const launchSteps = [
  { label: "Create application", detail: "Registering the app with Space" },
  { label: "Queue deployment", detail: "Adding the build to the deploy queue" },
  { label: "Build and deploy", detail: "Space builds the image and starts the container" },
];

function slugify(value: string) {
  return (
    value
      .replace(/\.git$/, "")
      .split("/")
      .filter(Boolean)
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || ""
  );
}

function repoUrl(value: string) {
  const v = value.trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[\w.-]+\/[\w.-]+$/.test(v)) return `https://github.com/${v}`;
  return `https://${v}`;
}

function deploymentStatus(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const nested = d.deployment && typeof d.deployment === "object" ? (d.deployment as Record<string, unknown>) : null;
  const raw = nested?.status ?? d.status;
  return typeof raw === "string" ? raw : null;
}

type Props = {
  initialRepo: string;
  initialSource: "git" | "docker";
  plan: PlanId;
  projects: Project[];
  servers: PlatformServer[];
  error: string | null;
};

export function DeployWizard({ initialRepo, initialSource, plan, projects, servers, error: loadError }: Props) {
  const pro = plan === "pro" || plan === "enterprise";
  const [sourceMode, setSourceMode] = React.useState<"git" | "docker">(initialSource);
  const [dockerImage, setDockerImage] = React.useState("");
  const [dockerTag, setDockerTag] = React.useState("latest");
  const [dockerPort, setDockerPort] = React.useState("3000");
  const router = useRouter();
  const [repo, setRepo] = React.useState(initialRepo);
  const [branch, setBranch] = React.useState("main");
  const [buildPack, setBuildPack] = React.useState<BuildPack>("railpack");
  const [appName, setAppName] = React.useState(slugify(initialRepo));
  const [nameTouched, setNameTouched] = React.useState(false);
  const [projectMode, setProjectMode] = React.useState<"existing" | "new">(
    projects.length > 0 ? "existing" : "new",
  );
  const [projectUuid, setProjectUuid] = React.useState(projects[0]?.uuid ?? "");
  const [newProjectName, setNewProjectName] = React.useState("");
  const [environmentName, setEnvironmentName] = React.useState("production");
  const [serverUuid, setServerUuid] = React.useState(
    servers.find((s) => s.is_usable !== false && resourceState(s.status) !== "stopped")?.uuid ??
      servers[0]?.uuid ??
      "",
  );
  const [pickedFullName, setPickedFullName] = React.useState<string | null>(null);
  const [detection, setDetection] = React.useState<BuildDetection | null>(null);
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [baseDirectory, setBaseDirectory] = React.useState("");
  const [installCommand, setInstallCommand] = React.useState("");
  const [buildCommand, setBuildCommand] = React.useState("");
  const [startCommand, setStartCommand] = React.useState("");
  const [publishDirectory, setPublishDirectory] = React.useState("");
  const [dockerfileLocation, setDockerfileLocation] = React.useState("");
  const [portsExposes, setPortsExposes] = React.useState("");
  const [healthCheckPath, setHealthCheckPath] = React.useState("");

  const [phase, setPhase] = React.useState<"form" | "launching" | "done">("form");
  const [stepIndex, setStepIndex] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [createdUuid, setCreatedUuid] = React.useState<string | null>(null);
  const [deploymentUuid, setDeploymentUuid] = React.useState<string | null>(null);
  const [queueMessage, setQueueMessage] = React.useState<string | null>(null);
  const [deployStatus, setDeployStatus] = React.useState<string>("queued");

  const updateRepo = (value: string) => {
    setRepo(value);
    if (!nameTouched) setAppName(slugify(value));
  };

  const updateDockerImage = (value: string) => {
    setDockerImage(value);
    if (!nameTouched) {
      const withoutTag = value.split("@")[0];
      setAppName(slugify(withoutTag.split(":")[0]));
    }
  };

  const pickGithubRepo = (picked: PickedRepo) => {
    updateRepo(picked.url);
    setPickedFullName(picked.fullName ?? null);
    setBranch(picked.branch || "main");
    const lockedPack = picked.buildPack === "dockerfile" || picked.buildPack === "dockercompose" || picked.buildPack === "android";
    if (lockedPack && !pro) {
      setBuildPack("railpack");
      toast.info("This repository needs a Pro build pack", {
        description: "Dockerfile, Compose, and Android builds are part of Pro. Space will try auto-detect for now.",
      });
    } else {
      setBuildPack(picked.buildPack);
    }
    setDetection(picked.detection ?? null);
    setBaseDirectory(picked.detection?.suggested_root_directory ?? "");
    setInstallCommand(picked.detection?.suggested_install_command ?? "");
    setBuildCommand(picked.detection?.suggested_build_command ?? "");
    setStartCommand(picked.detection?.suggested_start_command ?? "");
    setPortsExposes(picked.detection?.suggested_port ? String(picked.detection.suggested_port) : "");
  };

  const selectedProject = projects.find((p) => p.uuid === projectUuid);
  const selectedServer = servers.find((s) => s.uuid === serverUuid);

  const sourceReady =
    sourceMode === "docker" ? pro && Boolean(dockerImage.trim()) : Boolean(repo.trim());
  const canSubmit =
    sourceReady &&
    Boolean(appName.trim()) &&
    (servers.length === 0 || Boolean(serverUuid)) &&
    (projectMode === "existing" ? Boolean(projectUuid) : Boolean(newProjectName.trim()));

  // Poll the real deployment status while the done screen is open.
  React.useEffect(() => {
    if (phase !== "done" || !deploymentUuid) return;
    if (deployStatus === "finished" || deployStatus === "failed" || deployStatus === "cancelled") return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/coolify/deployments/${encodeURIComponent(deploymentUuid)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data: unknown = await res.json();
        const next = deploymentStatus(data);
        if (!cancelled && next) setDeployStatus(next);
      } catch {
        // Keep the last known status. The next tick retries.
      }
    };

    void poll();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [phase, deploymentUuid, deployStatus]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setCreatedUuid(null);
    setDeploymentUuid(null);
    setQueueMessage(null);
    setDeployStatus("queued");
    setPhase("launching");
    setStepIndex(0);

    let appUuid: string | null = null;

    try {
      let targetProjectUuid = projectUuid;

      if (projectMode === "new") {
        const projectRes = await fetch("/api/coolify/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newProjectName.trim(),
            description: "Created from Space deploy wizard",
          }),
        });
        const projectData = (await projectRes.json()) as { uuid?: string; error?: string; message?: string };
        if (!projectRes.ok || !projectData.uuid) {
          throw new Error(projectData.error || projectData.message || "Could not create the project.");
        }
        targetProjectUuid = projectData.uuid;
      }

      let createRes: Response;
      if (sourceMode === "docker") {
        const rawImage = dockerImage.trim();
        const lastSlash = rawImage.lastIndexOf("/");
        const lastColon = rawImage.lastIndexOf(":");
        const imageHasTag = lastColon > lastSlash && !rawImage.includes("@");
        const imageName = imageHasTag ? rawImage.slice(0, lastColon) : rawImage;
        const imageTag = imageHasTag ? rawImage.slice(lastColon + 1) : dockerTag.trim() || "latest";

        createRes = await fetch("/api/coolify/applications/dockerimage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_uuid: targetProjectUuid,
            ...(serverUuid ? { server_uuid: serverUuid } : {}),
            environment_name: environmentName.trim() || "production",
            docker_registry_image_name: imageName,
            docker_registry_image_tag: imageTag,
            ports_exposes: dockerPort.trim() || "3000",
            name: appName.trim(),
            autogenerate_domain: true,
            ...(healthCheckPath.trim() ? { health_check_path: healthCheckPath.trim() } : {}),
          }),
        });
      } else if (pickedFullName) {
        createRes = await fetch("/api/coolify/space/github/deploy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            repo: pickedFullName,
            branch: branch.trim() || "main",
            build_pack: buildPack,
            name: appName.trim(),
            project_uuid: targetProjectUuid,
            environment_name: environmentName.trim() || "production",
            server_uuid: serverUuid || undefined,
            ...(baseDirectory.trim() ? { base_directory: baseDirectory.trim() } : {}),
            ...(installCommand.trim() ? { install_command: installCommand.trim() } : {}),
            ...(buildCommand.trim() ? { build_command: buildCommand.trim() } : {}),
            ...(startCommand.trim() ? { start_command: startCommand.trim() } : {}),
            ...(publishDirectory.trim() ? { publish_directory: publishDirectory.trim() } : {}),
            ...(dockerfileLocation.trim() ? { dockerfile_location: dockerfileLocation.trim() } : {}),
            ...(portsExposes.trim() ? { ports_exposes: portsExposes.trim() } : {}),
            ...(healthCheckPath.trim() ? { health_check_path: healthCheckPath.trim() } : {}),
          }),
        });
      } else {
        createRes = await fetch("/api/coolify/applications/public", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_uuid: targetProjectUuid,
            ...(serverUuid ? { server_uuid: serverUuid } : {}),
            environment_name: environmentName.trim() || "production",
            git_repository: repoUrl(repo),
            git_branch: branch.trim() || "main",
            build_pack: buildPack,
            name: appName.trim(),
            ...(portsExposes.trim() ? { ports_exposes: portsExposes.trim() } : {}),
            ...(healthCheckPath.trim() ? { health_check_path: healthCheckPath.trim() } : {}),
            ...(baseDirectory.trim() ? { base_directory: baseDirectory.trim() } : {}),
            ...(installCommand.trim() ? { install_command: installCommand.trim() } : {}),
            ...(buildCommand.trim() ? { build_command: buildCommand.trim() } : {}),
            ...(startCommand.trim() ? { start_command: startCommand.trim() } : {}),
            ...(publishDirectory.trim() ? { publish_directory: publishDirectory.trim() } : {}),
            ...(dockerfileLocation.trim() ? { dockerfile_location: dockerfileLocation.trim() } : {}),
          }),
        });
      }
      const createData = (await createRes.json()) as {
        uuid?: string;
        error?: string;
        message?: string;
      };
      if (!createRes.ok || !createData.uuid) {
        throw new Error(createData.error || createData.message || "Could not create the application.");
      }
      setCreatedUuid(createData.uuid);
      appUuid = createData.uuid;

      setStepIndex(1);
      const deployRes = await fetch("/api/coolify/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uuid: createData.uuid }),
      });
      const deployData = (await deployRes.json()) as {
        deployments?: { message?: string; deployment_uuid?: string }[];
        error?: string;
        message?: string;
      };
      if (!deployRes.ok) {
        throw new Error(
          deployData.error ||
            deployData.message ||
            deployData.deployments?.[0]?.message ||
            "The application was created, but the deploy could not be queued.",
        );
      }

      const first = deployData.deployments?.[0];
      setDeploymentUuid(first?.deployment_uuid ?? null);
      setQueueMessage(first?.message ?? null);
      setStepIndex(3);
      setPhase("done");
      toast.success("Deployment queued", { description: `${appName} is building now.` });
      router.refresh();
      router.push(`/applications/${encodeURIComponent(createData.uuid)}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      if (appUuid) {
        setError(message);
        setQueueMessage(message);
        setDeployStatus("failed");
        setPhase("done");
        toast.error("Application created", {
          description: "The deploy did not queue. Open the application and retry.",
        });
        router.refresh();
        return;
      }
      setError(message);
      setPhase("form");
      toast.error("Launch failed", { description: message });
    }
  };

  const reset = () => {
    setPhase("form");
    setStepIndex(0);
    setError(null);
    setCreatedUuid(null);
    setDeploymentUuid(null);
    setQueueMessage(null);
    setDeployStatus("queued");
  };

  const selectClass =
    "h-10 w-full appearance-none rounded-xl border border-input bg-surface-1 pl-3.5 pr-9 text-sm text-foreground outline-none transition-all focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-ring/25 disabled:opacity-50";

  const finished = deployStatus === "finished";
  const failed = deployStatus === "failed" || deployStatus === "cancelled";

  return (
    <div>
      <PageHeader
        eyebrow="New deploy"
        title="Deploy anything"
        description="Ship a Git repository, any language, or a prebuilt Docker image. Space builds, routes, and provisions HTTPS."
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href="/dashboard">
              <ArrowLeft className="size-3.5" />
              Dashboard
            </Link>
          </Button>
        }
      />

      {loadError && phase === "form" && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-3 text-[13px] text-foreground dark:text-foreground">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Stepper */}
      <div className="mb-6 flex flex-wrap items-center gap-2 text-xs">
        {["Source", "Configure", "Launch"].map((label, i) => {
          const activeIndex = phase === "form" ? 1 : 2;
          const isDone = phase === "done";
          return (
            <React.Fragment key={label}>
              {i > 0 && <span className="h-px w-6 bg-border sm:w-10" />}
              <span
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-medium transition-colors",
                  i === activeIndex
                    ? "border-primary/40 bg-primary/10 text-foreground"
                    : i === 2 && isDone
                      ? "border-foreground/40 bg-foreground/10 text-foreground"
                      : "border-border bg-surface-1 text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex size-4 items-center justify-center rounded-full font-mono text-[9px] font-bold",
                    i === activeIndex ? "bg-cosmic text-white" : "bg-surface-3 text-muted-foreground",
                  )}
                >
                  {i + 1}
                </span>
                {label}
              </span>
            </React.Fragment>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {phase === "form" && (
          <motion.form
            key="form"
            onSubmit={submit}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]"
          >
            <div className="space-y-4">
              {/* Source */}
              <section className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground">
                    <GitBranch className="size-4" />
                  </span>
                  <h2 className="text-[15px] font-semibold tracking-tight">Source</h2>
                  {!pro && (
                    <Badge variant="outline" className="ml-auto">
                      Free plan
                    </Badge>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-1 p-1">
                  {([
                    { id: "git", label: "Git repository", icon: GitBranch },
                    { id: "docker", label: "Docker image", icon: Container, pro: true },
                  ] as const).map((option) => {
                    const active = sourceMode === option.id;
                    const locked = "pro" in option && option.pro && !pro;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setSourceMode(option.id);
                          if (locked) {
                            toast.info("Docker image deploys are a Pro feature", {
                              description: "Upgrade to deploy any prebuilt image.",
                            });
                          }
                        }}
                        disabled={phase !== "form"}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[12.5px] font-medium transition-colors",
                          active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <option.icon className="size-3.5" />
                        {option.label}
                        {locked && <Lock className="size-3" />}
                      </button>
                    );
                  })}
                </div>

                <div className={cn("mt-4", sourceMode !== "git" && "hidden")}>
                  <GithubRepoPicker onSelect={pickGithubRepo} disabled={phase !== "form"} />
                </div>

                {sourceMode === "docker" && (
                  <div className="mt-4 space-y-4">
                    {!pro ? (
                      <div className="rounded-xl border border-warning/30 bg-warning/10 p-4">
                        <div className="flex items-center gap-2">
                          <Lock className="size-4" />
                          <p className="text-[13px] font-medium">Docker image deploys are part of Pro</p>
                        </div>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                          Deploy any prebuilt image from Docker Hub, GHCR, or a private registry. Pro also unlocks
                          Dockerfile and Docker Compose builds for any language.
                        </p>
                        <Button asChild size="sm" className="mt-3">
                          <Link href="/billing">
                            View Pro plan
                            <ArrowRight className="size-3.5" />
                          </Link>
                        </Button>
                      </div>
                    ) : null}
                    <div className="grid gap-4 sm:grid-cols-[1.6fr_0.8fr]">
                      <div className="min-w-0 space-y-2">
                        <Label htmlFor="docker-image">Docker image</Label>
                        <Input
                          id="docker-image"
                          value={dockerImage}
                          onChange={(e) => updateDockerImage(e.target.value)}
                          placeholder="nginx, ghcr.io/acme/api"
                          spellCheck={false}
                          className="min-w-0 font-mono text-[13px]"
                          disabled={phase !== "form" || !pro}
                        />
                      </div>
                      <div className="min-w-0 space-y-2">
                        <Label htmlFor="docker-tag">Tag</Label>
                        <Input
                          id="docker-tag"
                          value={dockerTag}
                          onChange={(e) => setDockerTag(e.target.value)}
                          placeholder="latest"
                          spellCheck={false}
                          className="font-mono text-[13px]"
                          disabled={phase !== "form" || !pro}
                        />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-[0.8fr_1.2fr]">
                      <div className="space-y-2">
                        <Label htmlFor="docker-port">Container port</Label>
                        <Input
                          id="docker-port"
                          value={dockerPort}
                          onChange={(e) => setDockerPort(e.target.value)}
                          placeholder="3000"
                          className="font-mono text-[13px]"
                          disabled={phase !== "form" || !pro}
                        />
                      </div>
                      <p className="self-end rounded-lg border border-border bg-surface-1 px-3 py-2 text-[11.5px] leading-relaxed text-muted-foreground">
                        Space pulls the image, routes the port, and provisions HTTPS automatically.
                      </p>
                    </div>
                  </div>
                )}

                <div className={cn("grid gap-4 sm:grid-cols-[1.6fr_0.8fr]", sourceMode !== "git" && "hidden")}>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="repo">Git repository</Label>
                    <Input
                      id="repo"
                      value={repo}
                      onChange={(e) => {
                        updateRepo(e.target.value);
                        setPickedFullName(null);
                      }}
                      placeholder="github.com/you/your-app"
                      spellCheck={false}
                      className="min-w-0 font-mono text-[13px]"
                      disabled={phase !== "form"}
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="branch">Branch</Label>
                    <Input
                      id="branch"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="main"
                      spellCheck={false}
                      className="font-mono text-[13px]"
                      disabled={phase !== "form"}
                    />
                  </div>
                </div>

                <div className={cn("mt-5", sourceMode !== "git" && "hidden")}>
                  <Label>Build method</Label>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {buildPacks.map((pack) => {
                      const active = buildPack === pack.id;
                      const locked = Boolean(pack.pro) && !pro;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              toast.info("Dockerfile, Compose, and Android builds are part of Pro", {
                                description: "Upgrade to deploy any language or multi-container stack.",
                              });
                              return;
                            }
                            setBuildPack(pack.id);
                            if (pack.id === "static" || pack.id === "android") {
                              setPortsExposes("80");
                            } else if (portsExposes === "80") {
                              setPortsExposes("");
                            }
                          }}
                          className={cn(
                            "relative flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
                            active
                              ? "border-primary/50 bg-primary/[0.09]"
                              : "border-border bg-surface-1 hover:border-foreground/20 hover:bg-surface-2",
                            locked && "opacity-80",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border",
                              active
                                ? "border-primary/40 bg-primary/15 text-foreground"
                                : "border-border bg-surface-2 text-muted-foreground",
                            )}
                          >
                            <pack.icon className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5 text-[13px] font-medium">
                              {pack.label}
                              {pack.recommended && (
                                <span className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  Default
                                </span>
                              )}
                              {pack.pro && (
                                <span className="inline-flex items-center gap-0.5 rounded-md border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-foreground">
                                  {!pro && <Lock className="size-2.5" />}
                                  Pro
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">
                              {pack.description}
                            </span>
                          </span>
                          {active && (
                            <span className="absolute right-2.5 top-2.5 flex size-4 items-center justify-center rounded-full bg-cosmic text-white">
                              <Check className="size-2.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 overflow-hidden rounded-xl border border-border bg-surface-1">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((value) => !value)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left"
                    >
                      <span className="flex items-center gap-2 text-[12.5px] font-medium">
                        <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                        Advanced build settings
                        {detection?.framework_label ? (
                          <span className="rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                            {detection.framework_label}
                          </span>
                        ) : null}
                      </span>
                      <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", showAdvanced && "rotate-180")} />
                    </button>
                    {showAdvanced ? (
                      <div className="grid gap-3 border-t border-border/60 p-3.5 sm:grid-cols-2">
                        {detection?.suggested_root_directory || detection?.framework_label ? (
                          <p className="sm:col-span-2 flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[11.5px] text-muted-foreground break-anywhere">
                            <Wand2 className="mt-0.5 size-3.5 shrink-0" />
                            Detected {detection?.framework_label || "framework"}
                            {detection?.monorepo ? " monorepo" : ""}
                            {detection?.package_manager ? ` · ${detection.package_manager}` : ""}
                            {detection?.node_version ? ` · Node ${detection.node_version}` : ""}. You can override every value.
                          </p>
                        ) : null}
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="base-directory">Root directory</Label>
                          <Input id="base-directory" value={baseDirectory} onChange={(e) => setBaseDirectory(e.target.value)} placeholder="./" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="ports-exposes">Port</Label>
                          <Input id="ports-exposes" value={portsExposes} onChange={(e) => setPortsExposes(e.target.value)} placeholder="3000" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="install-command">Install command</Label>
                          <Input id="install-command" value={installCommand} onChange={(e) => setInstallCommand(e.target.value)} placeholder="npm ci" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="build-command">Build command</Label>
                          <Input id="build-command" value={buildCommand} onChange={(e) => setBuildCommand(e.target.value)} placeholder="npm run build" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="start-command">Start command</Label>
                          <Input id="start-command" value={startCommand} onChange={(e) => setStartCommand(e.target.value)} placeholder="npm run start" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="publish-directory">Publish directory</Label>
                          <Input id="publish-directory" value={publishDirectory} onChange={(e) => setPublishDirectory(e.target.value)} placeholder="dist" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="dockerfile-location">Dockerfile</Label>
                          <Input id="dockerfile-location" value={dockerfileLocation} onChange={(e) => setDockerfileLocation(e.target.value)} placeholder="/Dockerfile" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <Label htmlFor="health-check">Health check path</Label>
                          <Input id="health-check" value={healthCheckPath} onChange={(e) => setHealthCheckPath(e.target.value)} placeholder="/" className="font-mono text-[12px]" disabled={phase !== "form"} />
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </section>

              {/* Target */}
              <section className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground/80">
                    <Server className="size-4" />
                  </span>
                  <h2 className="text-[15px] font-semibold tracking-tight">Target</h2>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="app-name">Application name</Label>
                    <Input
                      id="app-name"
                      value={appName}
                      onChange={(e) => {
                        setNameTouched(true);
                        setAppName(e.target.value);
                      }}
                      placeholder="my-app"
                      spellCheck={false}
                      disabled={phase !== "form"}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="environment">Environment</Label>
                    <Input
                      id="environment"
                      value={environmentName}
                      onChange={(e) => setEnvironmentName(e.target.value)}
                      placeholder="production"
                      disabled={phase !== "form"}
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="project">Project</Label>
                      <div className="inline-flex rounded-lg border border-border bg-surface-1 p-0.5 text-[10.5px]">
                        {(["existing", "new"] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setProjectMode(mode)}
                            disabled={mode === "existing" && projects.length === 0}
                            className={cn(
                              "rounded-md px-2 py-0.5 font-medium transition-colors disabled:opacity-40",
                              projectMode === mode
                                ? "bg-surface-3 text-foreground"
                                : "text-muted-foreground",
                            )}
                          >
                            {mode === "existing" ? "Existing" : "New"}
                          </button>
                        ))}
                      </div>
                    </div>
                    {projectMode === "existing" ? (
                      <div className="relative min-w-0">
                        <select
                          id="project"
                          value={projectUuid}
                          onChange={(e) => setProjectUuid(e.target.value)}
                          className={selectClass}
                          disabled={phase !== "form"}
                        >
                          {projects.map((p) => (
                            <option key={p.uuid} value={p.uuid}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      </div>
                    ) : (
                      <Input
                        id="project"
                        value={newProjectName}
                        onChange={(e) => setNewProjectName(e.target.value)}
                        placeholder="e.g. Orbit"
                        disabled={phase !== "form"}
                      />
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="server">Server</Label>
                    <div className="relative min-w-0">
                      <select
                        id="server"
                        value={serverUuid}
                        onChange={(e) => setServerUuid(e.target.value)}
                        className={selectClass}
                        disabled={phase !== "form" || servers.length === 0}
                      >
                        {servers.length === 0 && <option value="">Space Cloud (automatic)</option>}
                        {servers.map((s) => (
                          <option key={s.uuid} value={s.uuid}>
                            {s.name}
                            {s.is_reachable === false ? " (unreachable)" : ""}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-3 text-[13px] text-foreground dark:text-foreground">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" />
                    <span className="min-w-0 break-anywhere">
                      {error}
                      {(error.includes("Upgrade your plan") || error.includes("Pro plan")) && (
                        <Link href="/billing" className="ml-1 font-medium underline">
                          View plans
                        </Link>
                      )}
                    </span>
                  </div>
                )}
              </section>
            </div>

            {/* Summary */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-cosmic text-white">
                    <SpaceMark className="size-5" />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold tracking-tight">Launch summary</p>
                    <p className="text-[11.5px] text-muted-foreground">Build and deploy with Space</p>
                  </div>
                  <Badge variant={pro ? "success" : "outline"} className="ml-auto uppercase">
                    {pro ? "Pro" : "Free"}
                  </Badge>
                </div>

                <dl className="mt-5 space-y-3 text-[13px]">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">{sourceMode === "docker" ? "Image" : "Repository"}</dt>
                    <dd className="line-clamp-3 min-w-0 max-w-[60%] break-anywhere text-right font-mono text-[11.5px]">
                      {sourceMode === "docker"
                        ? dockerImage
                          ? `${dockerImage}:${dockerTag || "latest"}`
                          : "—"
                        : repoUrl(repo) || "—"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">{sourceMode === "docker" ? "Port" : "Branch"}</dt>
                    <dd className="inline-flex items-center gap-1 font-mono text-[11.5px]">
                      {sourceMode === "docker" ? (
                        <Container className="size-3" />
                      ) : (
                        <GitBranch className="size-3" />
                      )}
                      {sourceMode === "docker" ? dockerPort || "3000" : branch || "main"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Build</dt>
                    <dd className="text-[12.5px] font-medium">
                      {sourceMode === "docker"
                        ? "Prebuilt Docker image"
                        : buildPacks.find((p) => p.id === buildPack)?.label}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Project</dt>
                    <dd className="max-w-[60%] truncate text-right text-[12.5px] font-medium">
                      {projectMode === "existing"
                        ? selectedProject?.name || "—"
                        : newProjectName || "New project"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Server</dt>
                    <dd className="flex max-w-[60%] items-center gap-1.5 truncate text-right text-[12.5px] font-medium">
                      <Server className="size-3 text-muted-foreground" />
                      {selectedServer?.name || "Space Cloud"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Environment</dt>
                    <dd className="font-mono text-[11.5px]">{environmentName || "production"}</dd>
                  </div>
                </dl>

                <div className="mt-5 space-y-2 rounded-xl border border-border bg-surface-1 p-3.5 text-[12px] text-muted-foreground">
                  {[
                    "Space clones your repository and builds the image",
                    "Deploy logs stay available on the application page",
                    "Runtime output refreshes every 4 seconds",
                  ].map((line) => (
                    <p key={line} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-foreground" />
                      {line}
                    </p>
                  ))}
                </div>

                <Button type="submit" size="lg" className="mt-5 w-full" disabled={!canSubmit}>
                  <Rocket className="size-4" />
                  Deploy now
                </Button>
                {!canSubmit && (
                  <p className="mt-2 text-center text-[11px] text-muted-foreground">
                    {sourceMode === "docker" && !pro
                      ? "Docker image deploys need the Pro plan."
                      : "Add a source and a project to deploy."}
                  </p>
                )}
              </div>
            </aside>
          </motion.form>
        )}

        {phase === "launching" && (
          <motion.div
            key="launching"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mx-auto max-w-2xl"
          >
            <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
              <div className="flex flex-col items-center text-center">
                <div className="relative flex size-16 items-center justify-center">
                  <span className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-primary/50" />
                  <SpaceMark className="relative size-8" />
                </div>
                <h2 className="mt-4 text-xl font-semibold tracking-tight">Launching {appName}</h2>
                <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                  Space is creating the application and queuing the deployment.
                </p>
              </div>

              <ol className="mt-7 space-y-2">
                {launchSteps.map((step, i) => {
                  const state = i < stepIndex ? "done" : i === stepIndex ? "active" : "pending";
                  return (
                    <li
                      key={step.label}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border px-4 py-3 transition-all",
                        state === "active"
                          ? "border-primary/40 bg-primary/[0.08]"
                          : state === "done"
                            ? "border-border bg-surface-1"
                            : "border-transparent opacity-45",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border text-[10px]",
                          state === "done"
                            ? "border-foreground/40 bg-foreground/10 text-foreground"
                            : state === "active"
                              ? "border-primary/40 bg-primary/15 text-foreground"
                              : "border-border text-muted-foreground",
                        )}
                      >
                        {state === "done" ? (
                          <Check className="size-3.5" />
                        ) : state === "active" ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          i + 1
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-medium">{step.label}</p>
                        <p className="text-[11.5px] text-muted-foreground">{step.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </motion.div>
        )}

        {phase === "done" && (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-2xl"
          >
            <div className="rounded-2xl border border-border bg-card p-6 text-center sm:p-10">
              <div
                className={cn(
                  "mx-auto flex size-14 items-center justify-center rounded-full border",
                  failed
                    ? "border-foreground/40 bg-foreground/10 text-foreground"
                    : finished
                      ? "border-foreground/40 bg-foreground/10 text-foreground"
                      : "border-primary/30 bg-primary/10 text-foreground",
                )}
              >
                {failed ? (
                  <CircleAlert className="size-7" />
                ) : finished ? (
                  <Check className="size-7" />
                ) : (
                  <Loader2 className="size-7 animate-spin" />
                )}
              </div>
              <h2 className="mt-5 text-2xl font-semibold tracking-tight">
                {failed
                  ? "Deployment failed"
                  : finished
                    ? `${appName} is deployed`
                    : "Deployment queued"}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                {failed
                  ? "Space reported a failed deployment. Open the application to read the build logs."
                  : finished
                    ? "Space finished the build and started the new container."
                    : queueMessage ||
                      "Space is building the image and starting the container. This page updates as the status changes."}
              </p>

              <div className="mx-auto mt-6 flex max-w-sm items-center justify-between rounded-xl border border-border bg-surface-1 px-4 py-3 text-left">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-cosmic/15 text-foreground">
                    <Box className="size-4" />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium">{appName || "new-app"}</p>
                    <p className="font-mono text-[10.5px] text-muted-foreground">
                      {sourceMode === "docker"
                        ? `${dockerImage || "image"}:${dockerTag || "latest"}`
                        : `${branch || "main"} · ${buildPacks.find((p) => p.id === buildPack)?.label}`}
                    </p>
                  </div>
                </div>
                <Badge variant={failed ? "danger" : finished ? "success" : "primary"}>
                  {failed ? "Failed" : finished ? "Finished" : deployStatus.replace(/_/g, " ")}
                </Badge>
              </div>

              {error && (
                <p className="mt-4 text-[12.5px] text-foreground">{error}</p>
              )}

              <div className="mt-7 flex flex-col items-center justify-center gap-2 sm:flex-row">
                {createdUuid && (
                  <Button asChild size="lg">
                    <Link href={`/applications/${createdUuid}`}>
                      Open application
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                )}
                <Button asChild size="lg" variant="secondary">
                  <Link href="/deployments">View deployments</Link>
                </Button>
                <Button type="button" size="lg" variant="ghost" onClick={reset}>
                  Deploy another
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
