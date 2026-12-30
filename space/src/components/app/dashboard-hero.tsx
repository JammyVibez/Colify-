"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Boxes, Database, Plus, Server, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

const easeOut = [0.22, 1, 0.36, 1] as const;

type Meter = { label: string; value: number; total: number };

function HealthMeter({ label, value, total, icon: Icon }: Meter & { icon: React.ComponentType<{ className?: string }> }) {
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  const healthy = total > 0 && value === total;
  return (
    <div>
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Icon className="size-3.5" />
          {label}
        </span>
        <span className="font-mono text-[10.5px] text-foreground">
          {value}/{total}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(ratio * 100, total > 0 ? 4 : 0)}%` }}
          transition={{ duration: 0.9, ease: easeOut, delay: 0.15 }}
          className={healthy ? "h-full rounded-full bg-foreground" : "h-full rounded-full bg-foreground/60"}
        />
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
  servers,
  serversOnline,
  deploys24,
}: {
  teamName?: string | null;
  apps: number;
  appsRunning: number;
  databases: number;
  databasesRunning: number;
  servers: number;
  serversOnline: number;
  deploys24: number;
}) {
  const totalResources = apps + databases + servers;
  const issues =
    apps - appsRunning + (databases - databasesRunning) + (servers - serversOnline);
  const summary =
    totalResources === 0
      ? "Your workspace is ready. Deploy your first app or connect a repository to get started."
      : issues === 0
        ? "Everything is running. Ship a new release, check a server, or ask the assistant what changed."
        : `${issues} ${issues === 1 ? "resource needs" : "resources need"} attention. Open the list to inspect status and logs.`;

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: easeOut }}
      className="relative mb-4 overflow-hidden rounded-2xl border border-border bg-card p-4 backdrop-blur-xl sm:mb-5 sm:rounded-3xl sm:p-6"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-32 size-[420px] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.22),transparent_65%)] blur-3xl" />
        <div className="absolute -bottom-40 right-0 size-[380px] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.14),transparent_65%)] blur-3xl" />
        <div className="cosmic-grid absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_20%_0%,#000_10%,transparent_70%)]" />
      </div>

      <div className="relative grid gap-4 sm:gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2.5 py-1 text-[10.5px] font-medium text-muted-foreground">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
              </span>
              Live workspace
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2.5 py-1 text-[10.5px] text-muted-foreground">
              <Zap className="size-3 text-foreground" />
              {deploys24} deploys in the last 24 days
            </span>
          </div>

          <h1 className="mt-3 text-balance text-[24px] font-semibold leading-tight tracking-[-0.03em] sm:mt-3.5 sm:text-[32px]">
            Welcome back{teamName ? `, ${teamName}` : ""}.
          </h1>
          <p className="mt-1.5 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">
            {summary}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button asChild size="sm" className="shine">
              <Link href="/deploy">
                <Plus className="size-3.5" />
                New deploy
              </Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/deploy">
                Connect a repository
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/assistant">
                <Sparkles className="size-3.5" />
                AI assistant
              </Link>
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-surface-1/70 p-3.5 backdrop-blur sm:rounded-2xl sm:p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[12px] font-semibold tracking-tight">Workspace health</p>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
              live
            </span>
          </div>
          <div className="space-y-3">
            <HealthMeter label="Applications" value={appsRunning} total={apps} icon={Boxes} />
            <HealthMeter label="Databases" value={databasesRunning} total={databases} icon={Database} />
            <HealthMeter label="Servers" value={serversOnline} total={servers} icon={Server} />
          </div>
        </div>
      </div>
    </motion.section>
  );
}
