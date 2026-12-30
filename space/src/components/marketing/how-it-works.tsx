"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, GitBranch, Rocket, Server } from "lucide-react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";

const steps = [
  {
    number: "01",
    icon: GitBranch,
    title: "Point at a repository",
    description:
      "Give Space a Git URL and a branch. Pick auto-detect, a Dockerfile, a static site, or Compose.",
    code: "github.com/acme/storefront · main",
  },
  {
    number: "02",
    icon: Server,
    title: "Pick a project and server",
    description:
      "Space creates the application on a managed server for you. No Dockerfiles needed unless you want one.",
    code: "project: acme · env: production",
  },
  {
    number: "03",
    icon: Rocket,
    title: "Ship and watch it live",
    description:
      "Space builds and starts the container. Status and logs update while the deploy runs.",
    code: "deploy queued · logs streaming",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
            How it works
          </p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-[2.75rem]">
            From repo to running app in{" "}
            <span className="text-gradient-brand">three steps</span>
          </h2>
          <p className="mt-4 text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
            No servers to set up first. No Docker files to write. No guesswork.
            Just your code, running where you want it.
          </p>
        </Reveal>

        <div className="relative mt-16">
          <div className="pointer-events-none absolute left-0 right-0 top-[52px] hidden h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent lg:block" />
          <Stagger className="grid gap-4 lg:grid-cols-3" stagger={0.12}>
            {steps.map((step) => (
              <StaggerItem key={step.number}>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.3 }}
                  className="card-glow group relative h-full rounded-2xl border border-border bg-card p-6 backdrop-blur-xl"
                >
                  <div className="flex items-center justify-between">
                    <span className="relative flex size-12 items-center justify-center rounded-2xl border border-border bg-surface-2 text-foreground shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]">
                      <step.icon className="size-5" />
                      <span className="absolute -right-1.5 -top-1.5 rounded-full bg-cosmic px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                        {step.number}
                      </span>
                    </span>
                    <span className="font-mono text-[42px] font-semibold leading-none tracking-tighter text-foreground/[0.06] transition-colors group-hover:text-foreground/[0.12]">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                  <div className="no-scrollbar mt-5 flex items-center gap-2 overflow-x-auto rounded-xl border border-border bg-surface-1 px-3 py-2.5 font-mono text-[11.5px] text-muted-foreground">
                    <span className="text-foreground">›</span>
                    <span className="truncate">{step.code}</span>
                  </div>
                </motion.div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>

        <Reveal delay={0.15} className="mt-12 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/register">
              Deploy your first app
              <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/login">Sign in to your workspace</Link>
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
