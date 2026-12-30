"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Globe2, ShieldCheck, Timer } from "lucide-react";
import { SpaceLogo, SpaceMark } from "@/components/logo";
import { Starfield } from "@/components/marketing/starfield";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Bullet = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
};

type Props = {
  eyebrow: string;
  headline: React.ReactNode;
  description: string;
  bullets: Bullet[];
  children: React.ReactNode;
  footerNote?: string;
};

const deployLines = [
  { label: "git push space main", meta: "", tone: "text-foreground", dot: false },
  { label: "build complete", meta: "8.2s", tone: "text-emerald-400", dot: true },
  { label: "health check", meta: "ok", tone: "text-emerald-400", dot: true },
  { label: "live", meta: "app.space.sh", tone: "text-primary", dot: true },
];

export function AuthFrame({ eyebrow, headline, description, bullets, children, footerNote }: Props) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-background" />
        <div className="absolute -left-[18%] -top-[22%] h-[72vh] w-[82vw] animate-aurora rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.18),transparent_62%)] blur-3xl" />
        <div className="absolute -bottom-[28%] right-[-12%] h-[70vh] w-[70vw] animate-float-slow rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.12),transparent_64%)] blur-3xl" />
        <div className="cosmic-grid absolute inset-0 opacity-35 [mask-image:radial-gradient(ellipse_at_center,#000_18%,transparent_78%)]" />
        <Starfield density={1.1} />
        <div className="noise absolute inset-0 opacity-[0.035]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-6">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Back to Space home">
            <SpaceLogo />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link href="/">
                <ArrowLeft className="size-3.5" />
                Back
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-9 sm:py-12">
          <div className="grid w-full items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="hidden lg:block"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1/80 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground backdrop-blur">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                </span>
                {eyebrow}
              </span>

              <h1 className="mt-6 max-w-xl text-balance text-[40px] font-semibold leading-[1.03] tracking-[-0.045em] xl:text-[52px]">
                {headline}
              </h1>
              <p className="mt-5 max-w-lg text-pretty text-[15px] leading-relaxed text-muted-foreground">
                {description}
              </p>

              <div className="relative mt-8 max-w-lg overflow-hidden rounded-2xl border border-border/80 bg-surface-1/70 p-3 shadow-[0_40px_100px_-50px_rgba(0,0,0,0.9)] backdrop-blur-xl">
                <div className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-primary/15 blur-3xl" />
                <div className="relative flex items-center gap-2 border-b border-border/70 px-2 pb-2.5">
                  <span className="size-2 rounded-full bg-[#ff5f57]" />
                  <span className="size-2 rounded-full bg-[#febc2e]" />
                  <span className="size-2 rounded-full bg-[#28c840]" />
                  <span className="ml-1 font-mono text-[10px] text-muted-foreground">production · main</span>
                  <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-emerald-400">
                    <span className="size-1 rounded-full bg-emerald-400" />
                    live
                  </span>
                </div>
                <div className="relative space-y-2 px-2 pt-3">
                  {deployLines.map((line, index) => (
                    <motion.div
                      key={line.label}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.35 + index * 0.12, duration: 0.45 }}
                      className="flex items-center gap-2.5 font-mono text-[11.5px]"
                    >
                      {line.dot ? (
                        <span className={cn("size-1.5 rounded-full bg-current", line.tone)} />
                      ) : (
                        <span className="text-muted-foreground">$</span>
                      )}
                      <span className={line.tone}>{line.label}</span>
                      {line.meta && <span className="ml-auto text-[10px] text-muted-foreground">{line.meta}</span>}
                    </motion.div>
                  ))}
                </div>
                <div className="relative mt-3 flex items-center justify-between rounded-xl border border-border/70 bg-background/40 px-2.5 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                    <Globe2 className="size-3" />
                    HTTPS included
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">zero-downtime release</span>
                </div>
              </div>

              <div className="mt-8 grid max-w-lg grid-cols-3 gap-2.5">
                {bullets.map((bullet) => (
                  <div key={bullet.title} className="rounded-xl border border-border bg-surface-1/60 p-3 backdrop-blur">
                    <bullet.icon className="size-3.5 text-muted-foreground" />
                    <p className="mt-2 text-[11.5px] font-medium leading-tight">{bullet.title}</p>
                    <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">{bullet.text}</p>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-emerald-400" />
                  Isolated builds
                </span>
                <span className="h-3 w-px bg-border" />
                <span className="inline-flex items-center gap-1.5">
                  <Timer className="size-3.5" />
                  Median deploy 12s
                </span>
                <span className="h-3 w-px bg-border" />
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5" />
                  Free plan included
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 22, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="relative mx-auto w-full max-w-[440px]"
            >
              <div className="pointer-events-none absolute -inset-7 rounded-[36px] bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.18),transparent_62%)] blur-2xl" />
              <div className="glass-strong relative overflow-hidden rounded-[26px] p-6 shadow-[0_50px_120px_-45px_rgba(0,0,0,0.9)] sm:p-8">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/55 to-transparent" />
                <div className="pointer-events-none absolute -right-14 -top-16 size-40 rounded-full bg-primary/10 blur-3xl" />
                {children}
              </div>
              <p className="mt-5 text-center text-[11px] text-muted-foreground">
                {footerNote ?? "Space Cloud · Your session stays on Space servers."}
              </p>
            </motion.div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border/60 pt-4 text-[10.5px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <SpaceMark className="size-3.5" />
            Space Cloud
          </span>
          <span className="hidden sm:inline">Deploy apps, databases, and previews from one place.</span>
        </div>
      </div>
    </div>
  );
}
