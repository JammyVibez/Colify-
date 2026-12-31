import {
  Activity,
  ArrowUpRight,
  Check,
  GitCommitHorizontal,
  Globe2,
  Server,
} from "lucide-react";

const steps = [
  { label: "Clone repository", meta: "1.2s" },
  { label: "Build image", meta: "18.4s" },
  { label: "Health check", meta: "ok" },
  { label: "Route traffic", meta: "live" },
];

const metrics = [
  { label: "CPU", value: "1.8%", width: "w-[18%]" },
  { label: "Memory", value: "142 MB", width: "w-[36%]" },
  { label: "Requests", value: "2.4k/min", width: "w-[62%]" },
];

export function HeroPanel() {
  return (
    <div className="relative mx-auto w-full max-w-[540px]">
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_70px_-40px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="text-[12.5px] font-medium">Example app</span>
            <span className="truncate font-mono text-[10.5px] text-muted-foreground">main</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <span className="size-1 rounded-full bg-emerald-500" />
            Live
          </span>
        </div>

        <div className="grid gap-4 p-4 sm:grid-cols-[1.15fr_0.85fr]">
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
              Latest deploy
            </p>
            <div className="mt-2 flex min-w-0 items-center gap-2">
              <GitCommitHorizontal className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">54a2141</span>
              <span className="truncate text-[12px]">feat: deploy pipeline</span>
            </div>

            <div className="mt-4 space-y-2.5">
              {steps.map((step) => (
                <div key={step.label} className="flex items-center gap-2.5">
                  <span className="flex size-4 shrink-0 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Check className="size-2.5" />
                  </span>
                  <span className="text-[11.5px] text-muted-foreground">{step.label}</span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">{step.meta}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {metrics.map((metric) => (
              <div key={metric.label} className="rounded-xl border border-border bg-surface-1 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    {metric.label}
                  </span>
                  <span className="font-mono text-[10px] text-foreground">{metric.value}</span>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-3">
                  <div className={`h-full rounded-full bg-foreground/50 ${metric.width}`} />
                </div>
              </div>
            ))}
            <div className="rounded-xl border border-border bg-surface-1 p-2.5">
              <div className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                <Globe2 className="size-3" />
                <span className="truncate">app.space.sh</span>
                <ArrowUpRight className="ml-auto size-3 shrink-0" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-1 px-4 py-2.5 text-[10.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Server className="size-3" />
            Space Cloud
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Activity className="size-3" />
            HTTPS active
          </span>
        </div>
      </div>
    </div>
  );
}
