"use client";

import { motion } from "framer-motion";
import { Activity, Check, Database, GitBranch, Globe2, Server, Terminal } from "lucide-react";
import { SpaceMark } from "@/components/logo";

const satellites = [
  { label: "Deploy", icon: GitBranch, className: "left-0 top-8 sm:left-2 sm:top-10", delay: 0 },
  { label: "Database", icon: Database, className: "right-0 top-2 sm:right-2 sm:top-4", delay: 0.4 },
  { label: "Logs", icon: Terminal, className: "right-0 bottom-14 sm:right-2 sm:bottom-16", delay: 0.8 },
  { label: "Servers", icon: Server, className: "bottom-2 left-6 sm:bottom-4 sm:left-10", delay: 1.2 },
];

export function OrbitVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[560px]">
      <div className="pointer-events-none absolute inset-[14%] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.28),rgba(161,161,170,0.08)_52%,transparent_70%)] blur-2xl" />

      {/* Orbit rings */}
      <div className="absolute inset-[8%] rounded-full border border-border" />
      <div className="absolute inset-[22%] rounded-full border border-dashed border-primary/25" />
      <div className="absolute inset-[36%] rounded-full border border-border/70" />

      {/* Rotating orbit dots */}
      <div className="absolute inset-[8%] animate-orbit">
        <span className="absolute left-1/2 top-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-300 shadow-[0_0_14px_rgba(161,161,170,0.9)]" />
      </div>
      <div className="absolute inset-[22%] animate-orbit-reverse">
        <span className="absolute bottom-0 left-1/2 size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-zinc-400 shadow-[0_0_12px_rgba(161,161,170,0.9)]" />
      </div>

      {/* Center */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
      >
        <div className="relative flex size-24 items-center justify-center rounded-[28px] border border-primary/30 bg-card-solid/80 shadow-[0_30px_80px_-24px_rgba(161,161,170,0.8)] backdrop-blur-xl">
          <span className="absolute inset-0 animate-pulse-ring rounded-[28px] bg-primary/20" />
          <SpaceMark className="relative size-14" />
        </div>
      </motion.div>

      {/* Satellite cards */}
      {satellites.map((item) => (
        <motion.div
          key={item.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.25 + item.delay * 0.25, ease: [0.22, 1, 0.36, 1] }}
          className={`absolute ${item.className}`}
        >
          <div className="glass flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.7)]">
            <span className="flex size-7 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground">
              <item.icon className="size-3.5" />
            </span>
            <span className="text-[12.5px] font-medium">{item.label}</span>
          </div>
        </motion.div>
      ))}

      {/* Status chips */}
      <motion.div
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, delay: 0.75 }}
        className="glass-strong absolute left-1/2 top-0 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium"
      >
        <Activity className="size-3.5 text-foreground" />
        Live status
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.9 }}
        className="glass-strong absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap"
      >
        <Check className="size-3.5 text-foreground" />
        Zero-downtime releases
      </motion.div>
      <div className="glass-strong absolute right-4 top-1/2 hidden -translate-y-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium sm:flex">
        <Globe2 className="size-3.5 text-foreground/80" />
        HTTPS included
      </div>
    </div>
  );
}
