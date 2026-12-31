"use client";

import { Gauge, Layers, RotateCcw, Timer, Zap } from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";

const steps = [
  {
    step: "01",
    title: "Clone the branch",
    text: "Space imports the commit from Git and checks out the branch the application follows.",
  },
  {
    step: "02",
    title: "Build with the cache",
    text: "Railpack or your Dockerfile builds the image. Layers from earlier deploys are reused when they still match.",
  },
  {
    step: "03",
    title: "Check the container",
    text: "When a health check is configured, the new container has to answer before it receives traffic.",
  },
  {
    step: "04",
    title: "Start and keep the old image",
    text: "The proxy points at the new container. The previous image stays available for a rollback.",
  },
];

const facts = [
  {
    icon: Timer,
    title: "Build cache",
    text: "A small change can reuse the dependency layer instead of installing everything again.",
  },
  {
    icon: Layers,
    title: "One image per commit",
    text: "Every deploy has its own image tag, so a rollback points at a real earlier build.",
  },
  {
    icon: Gauge,
    title: "Logs as it runs",
    text: "Build output and runtime output stay attached to the deployment record.",
  },
];

export function Speed() {
  return (
    <section id="speed" className="relative py-20 sm:py-28">
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid items-start gap-12 lg:grid-cols-[1fr_0.95fr] lg:gap-16">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs text-muted-foreground">
              <Zap className="size-3.5 text-foreground" />
              Deploys
            </span>
            <h2 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-[2.75rem]">
              A deploy you can follow.
            </h2>
            <p className="mt-4 max-w-lg text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
              Each step appears in the deployment log with its own output. When
              something fails, you see whether it was the clone, the build, or
              the container that stopped.
            </p>

            <div className="mt-9 space-y-4">
              {steps.map((step) => (
                <div key={step.step} className="flex gap-4 rounded-2xl border border-border bg-card p-4">
                  <span className="font-mono text-[11px] font-semibold text-muted-foreground">{step.step}</span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium">{step.title}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Stagger className="grid gap-4 lg:sticky lg:top-24" stagger={0.1}>
            {facts.map((fact) => (
              <StaggerItem key={fact.title}>
                <div className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                    <fact.icon className="size-5" />
                  </span>
                  <div>
                    <p className="text-[15px] font-semibold tracking-tight">{fact.title}</p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{fact.text}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
            <StaggerItem>
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-1 p-4 text-[12.5px] text-muted-foreground">
                <RotateCcw className="size-4 shrink-0 text-foreground" />
                The previous image is kept before you need a rollback.
              </div>
            </StaggerItem>
          </Stagger>
        </div>
      </div>
    </section>
  );
}
