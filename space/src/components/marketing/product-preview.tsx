"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Boxes,
  Database,
  FolderKanban,
  LayoutDashboard,
  Rocket,
  Server,
  Settings,
  Sparkles,
  Terminal,
} from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "deploys", label: "Deploys", icon: Rocket },
  { id: "logs", label: "Logs", icon: Terminal },
] as const;

type TabId = (typeof tabs)[number]["id"];

const sidebar = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: Rocket, label: "Deploy" },
  { icon: FolderKanban, label: "Projects" },
  { icon: Boxes, label: "Applications" },
  { icon: Database, label: "Databases" },
  { icon: Server, label: "Servers" },
  { icon: Settings, label: "Settings" },
];

const series = [3, 5, 4, 7, 6, 9, 8, 12, 10, 14, 11, 16, 13, 18];

const deployments = [
  { app: "storefront", commit: "9f3c2a1", branch: "main", status: "Running", tone: "ok" },
  { app: "api-gateway", commit: "71e0b3d", branch: "main", status: "Running", tone: "ok" },
  { app: "docs-site", commit: "8d6a4f2", branch: "preview", status: "Building", tone: "busy" },
  { app: "worker-pool", commit: "c4019a8", branch: "main", status: "Queued", tone: "idle" },
] as const;

const logLines = [
  "[storefront] GET / 200 · 12ms",
  "[storefront] GET /_next/static/chunks/main.js 200 · 3ms",
  "[api-gateway] POST /api/checkout 201 · 84ms",
  "[storefront] cache hit · 99.2% lifetime",
  "[worker-pool] job payments.reconcile completed in 1.2s",
  "[storefront] GET /products/aurora-lamp 200 · 18ms",
  "[api-gateway] GET /api/health 200 · 2ms",
];

function shortPath(values: number[], w: number, h: number) {
  const max = Math.max(...values, 1);
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - (v / max) * h;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const w = 220;
  const h = 54;
  const line = shortPath(values, w, h);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={cn("h-14 w-full", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pp-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L ${w} ${h} L 0 ${h} Z`} fill="url(#pp-area)" />
      <motion.path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-1 p-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </span>
        <Icon className="size-3.5 text-muted-foreground" />
      </div>
      <p className="mt-1.5 text-xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function Overview() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Overview</p>
          <p className="mt-0.5 text-lg font-semibold tracking-tight">Welcome back, Acme</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-1 px-2 py-1 text-[10px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
          All systems operational
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <MiniStat icon={Boxes} label="Applications" value="24" />
        <MiniStat icon={Database} label="Databases" value="9" />
        <MiniStat icon={Server} label="Servers" value="6" />
      </div>

      <div className="rounded-xl border border-border bg-surface-1 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium">Deployment activity</span>
          <span className="font-mono text-[9px] text-muted-foreground">last 14 days</span>
        </div>
        <div className="mt-1 text-foreground/80">
          <Sparkline values={series} />
        </div>
      </div>

      <div className="space-y-1.5">
        {deployments.slice(0, 2).map((d) => (
          <div key={d.app} className="flex items-center gap-2 rounded-lg border border-border bg-surface-1 px-2.5 py-2">
            <span className="flex size-5 items-center justify-center rounded-md border border-border bg-surface-2">
              <Boxes className="size-3" />
            </span>
            <span className="text-[11px] font-medium">{d.app}</span>
            <span className="font-mono text-[9px] text-muted-foreground">{d.commit}</span>
            <span className="ml-auto inline-flex items-center gap-1 text-[9px] text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              {d.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Deploys() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Deploys</p>
          <p className="mt-0.5 text-lg font-semibold tracking-tight">Everything shipping</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-cosmic px-2.5 py-1 text-[10px] font-medium text-white">
          <Rocket className="size-3" />
          New deploy
        </span>
      </div>

      <div className="space-y-2">
        {deployments.map((d, i) => (
          <motion.div
            key={d.app}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            className="rounded-xl border border-border bg-surface-1 p-2.5"
          >
            <div className="flex items-center gap-2">
              <span className="flex size-6 items-center justify-center rounded-md border border-border bg-surface-2">
                <Boxes className="size-3" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-medium">{d.app}</p>
                <p className="truncate font-mono text-[9px] text-muted-foreground">
                  {d.commit} · {d.branch}
                </p>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px]",
                  d.tone === "ok"
                    ? "border-emerald-400/30 text-emerald-400"
                    : d.tone === "busy"
                      ? "border-border text-foreground"
                      : "border-border text-muted-foreground",
                )}
              >
                {d.tone === "busy" && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
                {d.status}
              </span>
            </div>
            {d.tone === "busy" && (
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3">
                <motion.div
                  className="h-full rounded-full bg-foreground/70"
                  initial={{ width: "10%" }}
                  animate={{ width: "72%" }}
                  transition={{ duration: 2.4, ease: "easeInOut", repeat: Infinity, repeatType: "reverse" }}
                />
              </div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function Logs() {
  const [count, setCount] = React.useState(4);
  React.useEffect(() => {
    const id = window.setInterval(() => {
      setCount((c) => (c >= logLines.length ? 4 : c + 1));
    }, 1400);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Runtime logs</p>
          <p className="mt-0.5 text-lg font-semibold tracking-tight">Live, every few seconds</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-1 px-2 py-1 text-[10px] text-muted-foreground">
          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
          streaming
        </span>
      </div>

      <div className="min-h-[220px] rounded-xl border border-border bg-[#070818] p-3 font-mono text-[10px] leading-relaxed">
        <AnimatePresence initial={false}>
          {logLines.slice(0, count).map((line) => (
            <motion.div
              key={line}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              className={cn("truncate", line.includes(" 2") ? "text-white/55" : "text-white/80")}
            >
              {line}
            </motion.div>
          ))}
        </AnimatePresence>
        <div className="mt-1 flex items-center gap-1 text-white/40">
          <span className="text-white/70">$</span>
          <span className="inline-block h-3 w-1.5 animate-blink bg-white/60" />
        </div>
      </div>
      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Activity className="size-3 text-emerald-400" />
          99.99% uptime
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="size-3" />
          AI summaries
        </span>
      </div>
    </div>
  );
}

export function ProductPreview() {
  const [tab, setTab] = React.useState<TabId>("overview");

  return (
    <section id="product" className="relative py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs text-muted-foreground">
            <Sparkles className="size-3.5 text-foreground" />
            The whole platform, one screen
          </span>
          <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-[2.75rem]">
            A control panel that <span className="text-gradient-brand">feels instant</span>
          </h2>
          <p className="mt-4 text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
            Status, deploys, and logs update live. Every action is one click away,
            and nothing makes you wait for a page to reload.
          </p>
        </div>

        <div className="relative mt-12">
          <div className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 rounded-[40px] bg-[radial-gradient(ellipse_at_top,rgba(161,161,170,0.18),transparent_65%)] blur-3xl" />

          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden rounded-2xl border border-border bg-card-solid/80 shadow-[0_60px_140px_-50px_rgba(0,0,0,0.9)] backdrop-blur-2xl"
          >
            {/* Browser chrome */}
            <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
                <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
                <span className="size-2.5 rounded-full bg-[#28c840]/80" />
              </div>
              <div className="mx-auto flex h-6 w-full max-w-sm items-center justify-center gap-1.5 rounded-md border border-border bg-surface-1 px-2 font-mono text-[10px] text-muted-foreground">
                <span className="size-2 rounded-full bg-foreground/20" />
                app.space.dev/dashboard
              </div>
              <span className="hidden w-12 sm:block" />
            </div>

            <div className="grid min-h-[460px] grid-cols-1 sm:grid-cols-[190px_1fr]">
              {/* Mini sidebar */}
              <aside className="hidden flex-col border-r border-border/70 bg-surface-1/40 p-3 sm:flex">
                <div className="flex items-center gap-2 px-2 pb-3">
                  <span className="flex size-6 items-center justify-center rounded-lg bg-cosmic">
                    <span className="size-2 rounded-full bg-white" />
                  </span>
                  <span className="text-[12px] font-semibold tracking-tight">Space</span>
                </div>
                <div className="space-y-0.5">
                  {sidebar.map((item) => (
                    <div
                      key={item.label}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-2 py-1.5 text-[10.5px]",
                        item.active
                          ? "border border-border bg-surface-2 text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      <item.icon className="size-3.5" />
                      {item.label}
                    </div>
                  ))}
                </div>
                <div className="mt-auto rounded-lg border border-border bg-surface-1 p-2.5">
                  <p className="text-[9px] font-medium">Pro plan</p>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full w-2/3 rounded-full bg-foreground/70" />
                  </div>
                  <p className="mt-1 font-mono text-[8px] text-muted-foreground">17 / 25 apps</p>
                </div>
              </aside>

              {/* Panel */}
              <div className="min-w-0 p-4 sm:p-5">
                <div className="mb-4 flex items-center gap-1 rounded-xl border border-border bg-surface-1 p-1">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={cn(
                        "relative inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[10.5px] font-medium transition-colors",
                        tab === t.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {tab === t.id && (
                        <motion.span
                          layoutId="product-preview-tab"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-lg border border-border bg-surface-2"
                        />
                      )}
                      <t.icon className="relative size-3" />
                      <span className="relative">{t.label}</span>
                    </button>
                  ))}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={tab}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                  >
                    {tab === "overview" && <Overview />}
                    {tab === "deploys" && <Deploys />}
                    {tab === "logs" && <Logs />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
