"use client";

import * as React from "react";
import { motion, useInView, useMotionValue, useSpring } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

function AnimatedNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const mv = useMotionValue(0);
  const spring = useSpring(mv, { duration: 1200, bounce: 0 });
  const [display, setDisplay] = React.useState(0);

  React.useEffect(() => {
    if (inView) mv.set(value);
  }, [inView, mv, value]);

  React.useEffect(() => {
    const unsub = spring.on("change", (v) => setDisplay(Math.round(v)));
    return () => unsub();
  }, [spring]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

export function StatCard({
  label,
  value,
  suffix,
  icon: Icon,
  hint,
  accent = "violet",
  delay = 0,
  meter,
}: {
  label: string;
  value: number;
  suffix?: string;
  icon: LucideIcon;
  hint?: React.ReactNode;
  accent?: "violet" | "cyan" | "emerald" | "amber";
  delay?: number;
  meter?: number;
}) {
  const accentClass = {
    violet: "from-zinc-800/20 to-transparent text-foreground",
    cyan: "from-[#a1a1aa]/20 to-transparent text-foreground/80",
    emerald: "from-foreground/25 to-transparent text-foreground",
    amber: "from-foreground/25 to-transparent text-foreground",
  }[accent];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
      className="card-glow group relative overflow-hidden rounded-2xl border border-border bg-card p-5 backdrop-blur-xl"
    >
      <div className={cn("pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-gradient-to-b blur-2xl", accentClass)} />
      <div className="relative flex items-start justify-between">
        <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {label}
        </p>
        <span className={cn("flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2", accentClass.split(" ").pop())}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="relative mt-3 text-[2rem] font-semibold leading-none tracking-tight">
        <AnimatedNumber value={value} suffix={suffix} />
      </p>
      {hint && <div className="relative mt-2 text-[12px] text-muted-foreground">{hint}</div>}
      {meter !== undefined && (
        <div className="relative mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.round(Math.min(1, Math.max(0, meter)) * 100)}%` }}
            transition={{ duration: 0.9, delay: delay + 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-foreground/70"
          />
        </div>
      )}
    </motion.div>
  );
}
