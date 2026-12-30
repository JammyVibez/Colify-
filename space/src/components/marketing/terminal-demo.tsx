"use client";

import * as React from "react";
import { motion } from "framer-motion";

const lines = [
  { text: "→ Resolving repository  github.com/acme/storefront", tone: "dim", delay: 0.2 },
  { text: "→ Build cache restored   dependencies reused", tone: "info", delay: 0.5 },
  { text: "→ Building container     railpack · node 22", tone: "dim", delay: 0.8 },
  { text: "→ Attaching volume       storefront-postgres", tone: "info", delay: 1.1 },
  { text: "→ Running migrations     up to date", tone: "dim", delay: 1.4 },
  { text: "→ Health check           200 OK", tone: "dim", delay: 1.7 },
  { text: "Deployed storefront · https://storefront.acme.dev", tone: "ok", delay: 2.0 },
];

export function TerminalDemo() {
  return (
    <div className="relative">
      <div className="pointer-events-none absolute -inset-4 rounded-[28px] bg-[radial-gradient(ellipse_at_top,rgba(161,161,170,0.22),transparent_70%)] blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-[#070818] shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#ff5f57]/85" />
            <span className="size-2.5 rounded-full bg-[#febc2e]/85" />
            <span className="size-2.5 rounded-full bg-[#28c840]/85" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
            space deploy · storefront
          </span>
        </div>
        <div className="overflow-x-auto p-4 font-mono text-[11.5px] leading-relaxed sm:p-5 sm:text-[12.5px]">
          {lines.map((line) => (
            <motion.div
              key={line.text}
              initial={{ opacity: 0, x: -6 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: line.delay }}
              className={
                line.tone === "ok"
                  ? "mt-2 text-foreground"
                  : line.tone === "info"
                    ? "text-foreground"
                    : "text-white/65"
              }
            >
              {line.text}
            </motion.div>
          ))}
          <div className="mt-2 flex items-center gap-2 text-white/50">
            <span className="text-foreground/80">$</span>
            <span className="inline-block h-3.5 w-1.5 animate-pulse bg-white/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
