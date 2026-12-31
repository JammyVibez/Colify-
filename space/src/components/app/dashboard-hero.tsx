"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  CircleDot,
  Clock3,
  Database,
  GitCommitHorizontal,
  Layers,
  Plus,
  Radio,
  Rocket,
  Server,
  Sparkles,
  TerminalSquare,
} from "lucide-react";
import type { DeploymentRecord } from "@/lib/types";
import { formatDuration, formatRelativeTime } from "@/lib/utils";
import { DeployStatusBadge } from "./status-badge";
import { Button } from "@/components/ui/button";

const easeOut = [0.22, 1, 0.36, 1] as const;

type Meter = { label: string; value: number; total: number; icon: React.ComponentType<{ className?: string }> };

function HealthRow({ label, value, total, icon: Icon }: Meter) {
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <div className="flex items-center gap-3">
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="truncate text-muted-foreground">{label}</span>
          <span className="font-mono text-[10.5px] tabular-nums text-foreground/80">
            {value}/{total}
          </span>
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-3">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${total > 0 ? Math.max(ratio * 100, 4) : 0}%` }}
            transition={{ duration: 0.8, ease: easeOut, delay: 0.1 }}
            className="h-full rounded-full bg-foreground/70"
          />
        </div>
      </div>
    </div>
  );
}

function DeployPulse({
  active,
  latest,
  successRate,
  deploys24,
}: {
  active?: DeploymentRecord | null;
  latest?: DeploymentRecord | null;
  successRate: number | null;
  deploys24: number;
}) {
  const deployment = active ?? latest;
  const isActive = Boolean(active);

  return (
    <div className="relative flex flex-col overflow-hidden rounded-2xl border border-border bg-background/55 p-4 backdrop-blur-xl sm:p-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-foreground/25 to-transparent" />
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[12px] font-semibold tracking-tight">
          <Radio className="size-3.5" />
          Deploy pulse
        </p>
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
          <span className={`size-1.5 rounded-full ${isActive ? "animate-pulse bg-emerald-400" : "bg-muted-foreground/50"}`} />
          {isActive ? "live" : "idle"}
        </span>
      </div>

      {deployment ? (
        <>
          <div className="mt-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                href={deployment.application_uuid ? `/applications/${deployment.application_uuid}` : "/deployments"}
                className="block truncate text-[15px] font-semibold tracking-tight hover:underline"
              >
                {deployment.application_name || "Application"}
              </Link>
              <p className="mt-1 flex items-center gap-1.5 truncate font-mono text-[10.5px] text-muted-foreground">
                <GitCommitHorizontal className="size-3 shrink-0" />
                {deployment.commit ? String(deployment.commit).slice(0, 7) : "manual deploy"}
                <span className="text-muted-foreground/50">·</span>
                {formatRelativeTime(deployment.created_at)}
              </p>
            </div>
            <DeployStatusBadge status={deployment.status} />
          </div>

          <p className="mt-3 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">
            {deployment.commit_message || (isActive ? "Build is running. Open the live logs to follow every step." : "The latest build has finished.")}
          </p>

          <div className="relative mt-4 h-1 overflow-hidden rounded-full bg-surface-3">
            {isActive ? (
              <motion.div
                initial={{ x: "-40%" }}
                animate={{ x: "140%" }}
                transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
                className="h-full w-1/3 rounded-full bg-emerald-400/80"
              />
            ) : (
              <div className="h-full w-full rounded-full bg-foreground/70" />
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3" />
              {deployment.duration_seconds
                ? `${deployment.duration_seconds}s`
                : formatDuration(deployment.created_at, deployment.finished_at)}
            </span>
            <Button asChild variant="ghost" size="xs">
              <Link href={deployment.application_uuid ? `/applications/${deployment.application_uuid}` : "/deployments"}>
                {isActive ? "Live logs" : "Open deploy"}
                <ArrowRight className="size-3" />
              </Link>
            </Button>
          </div>
        </>
      ) : (
        <div className="my-auto py-8 text-center">
          <span className="mx-auto flex size-10 items-center justify-center rounded-xl border border-border bg-surface-1">
            <Rocket className="size-4" />
          </span>
          <p className="mt-3 text-[13px] font-medium">No deployments yet</p>
          <p className="mt-1 text-[11.5px] text-muted-foreground">Paste a repository to ship the first one.</p>
          <Button asChild size="xs" className="mt-3">
            <Link href="/deploy">Deploy an app</Link>
          </Button>
        </div>
      )}

      <div className="mt-auto grid grid-cols-3 divide-x divide-border/60 border-t border-border/60 pt-3">
        <div className="pr-2">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.13em] text-muted-foreground">24d deploys</p>
          <p className="mt-0.5 text-[16px] font-semibold tabular-nums">{deploys24}</p>
        </div>
        <div className="px-3">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.13em] text-muted-foreground">Success</p>
          <p className="mt-0.5 text-[16px] font-semibold tabular-nums">
            {successRate === null ? "—" : `${successRate}%`}
          </p>
        </div>
        <div className="pl-3">
          <p className="font-mono text-[8.5px] uppercase tracking-[0.13em] text-muted-foreground">Window</p>
          <p className="mt-0.5 text-[16px] font-semibold tabular-nums">24d</p>
        </div>
      </div>
    </div>
  );
}

export function DashboardHero({
  teamName,
  apps,
  appsRunning,
  databases,
  databasesRunning,
  services,
  servicesRunning,
  servers,
  serversOnline,
  activeDeployment,
  latestDeployment,
  deploys24,
  successRate,
}: {
  teamName?: string | null;
  apps: number;
  appsRunning: number;
  databases: number;
  databasesRunning: number;
  services: number;
  servicesRunning: number;
  servers: number;
  serversOnline: number;
  activeDeployment?: DeploymentRecord | null;
  latestDeployment?: DeploymentRecord | null;
  deploys24: number;
  successRate: number | null;
}) {
  const totalResources = apps + databases + services + servers;
  const issues =
    apps - appsRunning +
    (databases - databasesRunning) +
    (services - servicesRunning) +
    (servers - serversOnline);
  const summary =
    totalResources === 0
      ? "Your workspace is ready. Deploy the first app or connect a repository to begin."
      : issues === 0
        ? "Everything is running. Start a deploy, inspect a resource, or ask the assistant what changed."
        : `${issues} ${issues === 1 ? "resource needs" : "resources need"} attention. Open the list to inspect status and logs.`;
  const running = appsRunning + databasesRunning + servicesRunning + serversOnline;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: easeOut }}
      className="relative mb-4 overflow-hidden rounded-3xl border border-border bg-card p-4 backdrop-blur-xl sm:mb-5 sm:p-6"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="cosmic-grid absolute inset-0 opacity-20 [mask-image:linear-gradient(to_bottom,#000_0%,transparent_75%)]" />
        <div className="absolute -left-24 -top-28 size-72 rounded-full bg-foreground/[0.045] blur-3xl" />
        <div className="absolute -bottom-32 right-0 size-80 rounded-full bg-foreground/[0.035] blur-3xl" />
      </div>

      <div className="relative grid gap-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-stretch">
        <div className="flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2.5 py-1 text-[10.5px] font-medium text-muted-foreground">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                </span>
                Workspace overview
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2.5 py-1 text-[10.5px] text-muted-foreground">
                <CircleDot className="size-3" />
                {running} running · {totalResources} resources
              </span>
            </div>

            <h1 className="mt-3 text-balance text-[25px] font-semibold leading-[1.08] tracking-[-0.035em] sm:mt-4 sm:text-[34px]">
              {teamName ? `${teamName} at a glance.` : "Your workspace at a glance."}
            </h1>
            <p className="mt-2 max-w-xl text-pretty text-[13px] leading-relaxed text-muted-foreground sm:text-sm">
              {summary}
            </p>
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm">
                <Link href="/deploy">
                  <Plus className="size-3.5" />
                  New deploy
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href="/deployments">
                  <TerminalSquare className="size-3.5" />
                  Deployment logs
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/assistant">
                  <Sparkles className="size-3.5" />
                  Ask Space
                </Link>
              </Button>
            </div>

            <div className="mt-5 grid gap-3 border-t border-border/70 pt-4 sm:grid-cols-2">
              <HealthRow label="Applications" value={appsRunning} total={apps} icon={Boxes} />
              <HealthRow label="Databases" value={databasesRunning} total={databases} icon={Database} />
              <HealthRow label="Services" value={servicesRunning} total={services} icon={Layers} />
              <HealthRow label="Servers" value={serversOnline} total={servers} icon={Server} />
            </div>
          </div>
        </div>

        <DeployPulse
          active={activeDeployment}
          latest={latestDeployment}
          successRate={successRate}
          deploys24={deploys24}
        />
      </div>

      <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/60 pt-3 text-[10.5px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="size-3" />
          {serversOnline} of {servers} servers reachable
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Rocket className="size-3" />
          {deploys24} deployments in 24 days
        </span>
        <span className="ml-auto hidden items-center gap-1.5 font-mono uppercase tracking-[0.12em] sm:inline-flex">
          <Radio className="size-3" />
          realtime
        </span>
      </div>
    </motion.section>
  );
}
