"use client";

import { motion } from "framer-motion";
import { Gauge, Layers, Timer, Zap } from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

const metrics = [
  {
    icon: Timer,
    value: "Seconds",
    label: "Warm deploys",
    text: "Reused build caches turn a small change into a quick image rebuild.",
  },
  {
    icon: Layers,
    value: "Zero",
    label: "Downtime",
    text: "Traffic switches only after the new container passes its health check.",
  },
  {
    icon: Gauge,
    value: "Live",
    label: "Status",
    text: "Deploy status and runtime logs update while the build runs.",
  },
];

const comparison = [
  { label: "Space", width: "32%", tone: "bg-cosmic", time: "fast path" },
  { label: "Cold build", width: "58%", tone: "bg-zinc-500/60", time: "full rebuild" },
  { label: "Manual setup", width: "100%", tone: "bg-muted-foreground/30", time: "server by hand" },
];

export function Speed() {
  return (
    <section id="speed" className="relative overflow-hidden py-20 sm:py-28">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[820px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.14),transparent_65%)] blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_0.95fr] lg:gap-16">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs text-muted-foreground">
              <Zap className="size-3.5 text-foreground" />
              Built for speed
            </span>
            <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-[2.75rem]">
              The fastest path from{" "}
              <span className="text-gradient-brand">git push to live</span>
            </h2>
            <p className="mt-4 max-w-lg text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
              Space keeps the interface out of your way and lets the platform
              engine do what it does best. Cache-aware builds, health-checked
              releases, and a proxy switch that never drops a request.
            </p>

            <div className="mt-9 space-y-5">
              {comparison.map((row, i) => (
                <div key={row.label}>
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <span className={cn("font-medium", i === 0 ? "text-foreground" : "text-muted-foreground")}>
                      {row.label}
                    </span>
                    <span className="font-mono text-[10.5px] text-muted-foreground">{row.time}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full border border-border bg-surface-1">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: row.width }}
                      viewport={{ once: true, margin: "-60px" }}
                      transition={{ duration: 0.9, delay: 0.1 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                      className={cn("h-full rounded-full", row.tone)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Stagger className="grid gap-4" stagger={0.1}>
            {metrics.map((metric) => (
              <StaggerItem key={metric.label}>
                <div className="glass card-glow flex items-start gap-4 rounded-2xl p-5 backdrop-blur-xl">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                    <metric.icon className="size-5" />
                  </span>
                  <div>
                    <p className="text-2xl font-semibold tracking-tight">
                      {metric.value}{" "}
                      <span className="text-gradient-brand">{metric.label}</span>
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                      {metric.text}
                    </p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}
