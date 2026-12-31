"use client";

import { motion } from "framer-motion";
import {
  Activity,
  Database,
  GitBranch,
  GitPullRequest,
  Globe2,
  KeyRound,
  Rocket,
  RotateCcw,
  Server,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

function IconTile({
  icon: Icon,
  className,
}: {
  icon: React.ComponentType<{ className?: string }>;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground shadow-[0_1px_0_rgba(255,255,255,0.06)_inset]",
        className,
      )}
    >
      <Icon className="size-[18px]" />
    </span>
  );
}

function FeatureCard({
  icon,
  title,
  description,
  className,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <StaggerItem className={className}>
      <motion.div
        whileHover={{ y: -4 }}
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
          event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
        }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6"
      >
        <IconTile icon={icon} />
        <h3 className="mt-5 text-[17px] font-semibold tracking-tight">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
        {children && <div className="mt-5 flex-1">{children}</div>}
      </motion.div>
    </StaggerItem>
  );
}

function CommitVisual() {
  const commits = [
    { sha: "9f3c2a1", msg: "feat: new pricing section" },
    { sha: "8d6a4f2", msg: "fix: cart total on mobile" },
    { sha: "71e0b3d", msg: "feat: onboarding progress" },
  ];
  return (
    <div className="space-y-2">
      {commits.map((c, i) => (
        <div
          key={c.sha}
          className="flex items-center gap-3 rounded-xl border border-border bg-surface-1 px-3 py-2.5 text-xs"
        >
          <span className="relative flex size-2">
            {i === 0 && (
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-foreground opacity-60" />
            )}
            <span
              className={cn(
                "relative inline-flex size-2 rounded-full",
                i === 0 ? "bg-foreground" : "bg-muted-foreground/50",
              )}
            />
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">{c.sha}</span>
          <span className="truncate text-foreground/85">{c.msg}</span>
          <span className="ml-auto hidden items-center gap-1 font-mono text-[10px] text-foreground sm:flex">
            <Rocket className="size-3" />
            built
          </span>
        </div>
      ))}
      <div className="flex items-center gap-2 pl-1 pt-1 text-[11px] text-muted-foreground">
        <GitPullRequest className="size-3.5 text-foreground/80" />
        Every pull request can get its own preview URL
      </div>
    </div>
  );
}

function DatabaseVisual() {
  const rows = [
    { name: "PostgreSQL", meta: "17 · 2 GB" },
    { name: "Redis", meta: "7 · in-memory" },
    { name: "MongoDB", meta: "7 · 1 GB" },
    { name: "MySQL", meta: "8 · 2 GB" },
  ];
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div
          key={r.name}
          className="flex items-center gap-3 rounded-xl border border-border bg-surface-1 px-3 py-2.5 transition-colors hover:bg-surface-2"
        >
          <span className="flex size-7 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground/80">
            <Database className="size-3.5" />
          </span>
          <span className="text-xs font-medium">{r.name}</span>
          <span className="ml-auto font-mono text-[10.5px] text-muted-foreground">{r.meta}</span>
          <span className="size-1.5 rounded-full bg-foreground shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
        </div>
      ))}
    </div>
  );
}

function ServersVisual() {
  const servers = [
    { code: "FRA", name: "Frankfurt", ip: "203.0.113.10", online: true },
    { code: "NYC", name: "New York", ip: "203.0.113.24", online: true },
    { code: "SIN", name: "Singapore", ip: "203.0.113.31", online: true },
    { code: "GRU", name: "Sao Paulo", ip: "203.0.113.42", online: false },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {servers.map((r) => (
        <div
          key={r.code}
          className="rounded-xl border border-border bg-surface-1 px-3 py-2.5 transition-colors hover:bg-surface-2"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold tracking-wider text-foreground">
              {r.code}
            </span>
            <span
              className={cn(
                "size-1.5 rounded-full",
                r.online
                  ? "bg-foreground shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                  : "bg-muted-foreground/40",
              )}
            />
          </div>
          <p className="mt-1 text-[11.5px] font-medium text-foreground/85">{r.name}</p>
          <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{r.ip}</p>
        </div>
      ))}
    </div>
  );
}

function EnvVisual() {
  return (
    <div className="rounded-xl border border-border bg-surface-1 p-3 font-mono text-[11px]">
      <div className="flex items-center gap-2 text-muted-foreground">
        <KeyRound className="size-3.5 text-foreground" />
        production.env
      </div>
      <div className="mt-2.5 space-y-1.5">
        <p className="truncate text-foreground/80">DATABASE_URL=postgres://...</p>
        <p className="truncate text-foreground/80">APP_KEY=base64:••••••••••</p>
        <p className="truncate text-foreground/80">STRIPE_SECRET=sk_live_••••</p>
      </div>
    </div>
  );
}

function RollbackVisual() {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-1 p-3 text-[11.5px]">
      <RotateCcw className="size-3.5 text-foreground/80" />
      <span className="text-foreground/85">Previous release kept</span>
      <span className="ml-auto rounded-md border border-border bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
        one click
      </span>
    </div>
  );
}

const features = [
  {
    icon: GitBranch,
    title: "Deploy from Git",
    description:
      "Connect a repository and choose a branch. A push builds the code, starts the container, and keeps the previous release.",
    visual: <CommitVisual />,
    className: "lg:col-span-2",
  },
  {
    icon: Database,
    title: "Managed databases",
    description:
      "Create PostgreSQL, MySQL, MongoDB, or Redis in the same project. Copy the connection string from the database page.",
    visual: <DatabaseVisual />,
    className: "lg:col-span-1",
  },
  {
    icon: Server,
    title: "Servers you can see",
    description:
      "Space Cloud is ready for your first app. Platform admins can connect more servers and choose where resources run.",
    visual: <ServersVisual />,
    className: "lg:col-span-1",
  },
  {
    icon: ShieldCheck,
    title: "Environment variables",
    description:
      "Values are stored by the API and injected at deploy time. The browser only holds the values you open.",
    visual: <EnvVisual />,
    className: "lg:col-span-1",
  },
  {
    icon: Terminal,
    title: "Logs when a deploy fails",
    description:
      "Build output and runtime logs stay on the application page, so a failed deploy shows the step that stopped.",
    visual: (
      <div className="flex items-center justify-between rounded-xl border border-border bg-surface-1 p-3 text-[11.5px]">
        <span className="inline-flex items-center gap-2 text-foreground/85">
          <Activity className="size-3.5 text-foreground" />
          Build and runtime logs
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">kept per deploy</span>
      </div>
    ),
    className: "lg:col-span-1",
  },
  {
    icon: Globe2,
    title: "Health-checked releases",
    description:
      "A new container must pass its health check before traffic moves. The previous image stays available for rollback.",
    visual: <RollbackVisual />,
    className: "lg:col-span-2",
  },
];

export function Features() {
  return (
    <section id="features" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs text-muted-foreground">
            <Zap className="size-3.5 text-foreground" />
            What you get
          </span>
          <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-[2.75rem]">
            A deploy is more than a build.
          </h2>
          <p className="mt-4 text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
            Space keeps the parts you need after the build: logs, domains,
            environment variables, databases, and the last release.
          </p>
        </Reveal>

        <Stagger className="mt-14 grid gap-4 lg:grid-cols-3" stagger={0.08}>
          {features.map((feature) => (
            <FeatureCard
              key={feature.title}
              icon={feature.icon}
              title={feature.title}
              description={feature.description}
              className={feature.className}
            >
              {feature.visual}
            </FeatureCard>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
