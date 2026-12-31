"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroPanel } from "./hero-panel";
import { TerminalDemo } from "./terminal-demo";

const easeOut = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-32 pb-16 sm:pt-40 sm:pb-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid items-center gap-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-8">
          {/* Copy */}
          <div className="relative z-10 text-center lg:text-left">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: easeOut }}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 py-1 pl-1.5 pr-3 text-xs text-muted-foreground"
            >
              <span className="inline-flex size-1.5 rounded-full bg-emerald-500" />
              Git deploys · managed databases · live logs
              <ArrowRight className="size-3" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.08, ease: easeOut }}
              className="mt-6 text-balance text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-5xl lg:text-[3.5rem]"
            >
              Deploy your app.
              <br className="hidden sm:block" /> See the whole stack.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.18, ease: easeOut }}
              className="mx-auto mt-6 max-w-xl text-pretty text-[16.5px] leading-relaxed text-muted-foreground sm:text-lg lg:mx-0"
            >
              Connect a repository. Space builds it, starts it, and gives you a
              live URL. Domains, databases, and logs stay in the same workspace.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.28, ease: easeOut }}
              className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start"
            >
              <Button asChild size="lg" className="group w-full sm:w-auto">
                <Link href="/register">
                  Deploy an app
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                <Link href="#how">
                  See a deploy
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.42 }}
              className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground lg:justify-start"
            >
              <span className="inline-flex items-center gap-1.5">
                <CircleCheck className="size-3.5 text-foreground" />
                Health-checked releases
              </span>
              <span className="hidden h-3 w-px bg-border sm:block" />
              <span className="inline-flex items-center gap-1.5">
                <CircleCheck className="size-3.5 text-foreground" />
                HTTPS and domains
              </span>
              <span className="hidden h-3 w-px bg-border sm:block" />
              <span className="inline-flex items-center gap-1.5">
                <CircleCheck className="size-3.5 text-foreground" />
                Build and runtime logs
              </span>
            </motion.div>
          </div>

          {/* Visual */}
          <div className="relative">
            <HeroPanel />
          </div>
        </div>

        {/* Terminal */}
        <div id="demo" className="mx-auto mt-16 max-w-3xl sm:mt-24">
          <div className="mb-5 text-center">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
              Sample deploy
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              What happens after <code className="font-mono text-[0.9em]">git push</code>
            </h2>
          </div>
          <TerminalDemo />
        </div>
      </div>
    </section>
  );
}
