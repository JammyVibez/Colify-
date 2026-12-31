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
    title: "Choose a repository",
    description:
      "Connect GitHub or paste a public Git URL. Pick a branch and let Space detect the build pack.",
    code: "github.com/your-name/storefront · main",
  },
  {
    number: "02",
    icon: Server,
    title: "Pick a project",
    description:
      "Choose a project and, for platform admins, a server. Space creates the application and a generated domain.",
    code: "project: storefront · environment: production",
  },
  {
    number: "03",
    icon: Rocket,
    title: "Deploy and watch",
    description:
      "Space clones the repository, builds it, checks the health endpoint, and starts the container.",
    code: "build · health check · running",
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
            Three steps to a running app.
          </h2>
          <p className="mt-4 text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
            No local Docker setup. Start from a repository and change the build
            commands later if your project needs it.
          </p>
        </Reveal>

        <div className="relative mt-16">
          <div className="pointer-events-none absolute left-0 right-0 top-[52px] hidden h-px bg-border lg:block" />
          <Stagger className="grid gap-4 lg:grid-cols-3" stagger={0.12}>
            {steps.map((step) => (
              <StaggerItem key={step.number}>
                <motion.div
                  whileHover={{ y: -4 }}
                  transition={{ duration: 0.3 }}
                  className="card-glow group relative h-full rounded-2xl border border-border bg-card p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="relative flex size-12 items-center justify-center rounded-2xl border border-border bg-surface-2 text-foreground shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]">
                      <step.icon className="size-5" />
                      <span className="absolute -right-1.5 -top-1.5 rounded-full bg-cosmic px-1.5 py-0.5 font-mono text-[9px] font-bold">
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
              Deploy an app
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
