"use client";

import * as React from "react";
import { animate, motion, useInView, useMotionValue } from "framer-motion";

function Counter({ value, decimals = 0, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const mv = useMotionValue(0);
  const [display, setDisplay] = React.useState(0);

  React.useEffect(() => {
    const unsubscribe = mv.on("change", (next) => setDisplay(next));
    return unsubscribe;
  }, [mv]);

  React.useEffect(() => {
    if (!inView) return;
    const controls = animate(mv, value, { duration: 1.4, ease: [0.22, 1, 0.36, 1] });
    return () => controls.stop();
  }, [inView, mv, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}

const stats = [
  { value: 12000, suffix: "+", label: "Deploys shipped", note: "and counting" },
  { value: 99.99, decimals: 2, suffix: "%", label: "Platform uptime", note: "rolling 90 days" },
  { value: 38, suffix: "s", label: "Median warm deploy", note: "cache-aware builds" },
  { value: 24, suffix: "/7", label: "Live status", note: "logs and metrics" },
];

const logos = ["Northwind", "Acme", "Globex", "Umbrella", "Initech", "Hooli", "Soylent"];

export function StatsBand() {
  return (
    <section className="relative border-y border-border/60 py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:items-center lg:gap-16">
          <div>
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Built for teams that ship
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 opacity-55 grayscale">
              {logos.map((name) => (
                <span key={name} className="text-[13px] font-semibold tracking-tight text-foreground">
                  {name}
                </span>
              ))}
            </div>
            <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
              From a side project on a Raspberry Pi to a fleet of servers, Space
              keeps every deploy fast and every status honest.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.55, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
              >
                <p className="text-[1.75rem] font-semibold tracking-tight">
                  <Counter value={stat.value} decimals={stat.decimals} suffix={stat.suffix} />
                </p>
                <p className="mt-1 text-[12.5px] font-medium">{stat.label}</p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">{stat.note}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
