"use client";

import * as React from "react";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { Check, Copy, Loader2, Play, RotateCcw, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

type Line = { text: string; tone: "dim" | "info" | "ok"; at: number };

const LINES: Line[] = [
  { text: "→ Resolving repository   github.com/acme/storefront", tone: "dim", at: 450 },
  { text: "→ Build cache restored    dependencies reused", tone: "info", at: 950 },
  { text: "→ Building container      railpack · node 22", tone: "dim", at: 1500 },
  { text: "→ Attaching volume        storefront-postgres", tone: "info", at: 2050 },
  { text: "→ Running migrations      up to date", tone: "dim", at: 2550 },
  { text: "→ Health check            200 OK", tone: "dim", at: 3050 },
];

const DONE_AT = 3550;
const TOTAL = 4000;

type Phase = "idle" | "running" | "done";

export function TerminalDemo() {
  const ref = React.useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-120px" });
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [visible, setVisible] = React.useState(0);
  const [progress, setProgress] = React.useState(0);
  const [elapsed, setElapsed] = React.useState(0);
  const [copied, setCopied] = React.useState(false);
  const timers = React.useRef<number[]>([]);

  const clearTimers = React.useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  const run = React.useCallback(() => {
    clearTimers();
    setPhase("running");
    setVisible(0);
    setProgress(0);
    setElapsed(0);
    setCopied(false);

    LINES.forEach((line, index) => {
      timers.current.push(
        window.setTimeout(() => setVisible(index + 1), line.at),
      );
    });
    timers.current.push(
      window.setTimeout(() => {
        setVisible(LINES.length);
        setPhase("done");
      }, DONE_AT),
    );

    const started = performance.now();
    const tick = () => {
      const ratio = Math.min(1, (performance.now() - started) / TOTAL);
      setProgress(ratio);
      setElapsed(Math.round((ratio * TOTAL) / 1000 * 10) / 10);
      if (ratio < 1) {
        timers.current.push(window.setTimeout(tick, 60));
      }
    };
    tick();
  }, [clearTimers]);

  React.useEffect(() => {
    if (inView) run();
    return clearTimers;
  }, [inView, run, clearTimers]);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText("https://storefront.acme.dev");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const done = phase === "done";

  return (
    <div ref={ref} className="relative">
      <div className="pointer-events-none absolute -inset-4 rounded-[28px] bg-[radial-gradient(ellipse_at_top,rgba(161,161,170,0.22),transparent_70%)] blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-[#070818] shadow-[0_40px_100px_-40px_rgba(0,0,0,0.9)]">
        {/* Title bar */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#ff5f57]/85" />
            <span className="size-2.5 rounded-full bg-[#febc2e]/85" />
            <span className="size-2.5 rounded-full bg-[#28c840]/85" />
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
            <Terminal className="size-3" />
            space deploy · storefront
          </span>
          <button
            type="button"
            onClick={run}
            disabled={phase === "running"}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-white/60 transition-colors hover:border-white/25 hover:text-white disabled:opacity-40"
          >
            {done ? <RotateCcw className="size-3" /> : <Play className="size-3" />}
            {done ? "again" : "run"}
          </button>
        </div>

        {/* Progress */}
        <div className="relative h-px w-full overflow-hidden bg-white/[0.06]">
          <motion.div
            className="h-full bg-gradient-to-r from-white/40 via-white to-white/50"
            animate={{ width: `${progress * 100}%` }}
            transition={{ ease: "linear", duration: 0.1 }}
          />
        </div>

        {/* Body */}
        <div className="min-h-[210px] overflow-x-auto p-4 font-mono text-[11.5px] leading-relaxed sm:p-5 sm:text-[12.5px]">
          <AnimatePresence initial={false}>
            {LINES.slice(0, visible).map((line) => (
              <motion.div
                key={line.text}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                className={line.tone === "info" ? "text-white/90" : "text-white/60"}
              >
                {line.text}
              </motion.div>
            ))}
          </AnimatePresence>

          <AnimatePresence>
            {done && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-2 flex flex-wrap items-center gap-2 text-white"
              >
                <span className="inline-flex size-4 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                  <Check className="size-3" />
                </span>
                Deployed storefront in {elapsed.toFixed(1)}s
                <button
                  type="button"
                  onClick={copyUrl}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[11px] text-white/70 transition-colors hover:border-white/25 hover:text-white"
                >
                  https://storefront.acme.dev
                  {copied ? <Check className="size-3 text-emerald-300" /> : <Copy className="size-3" />}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!done && (
            <div className="mt-2 flex items-center gap-2 text-white/50">
              <span className="text-white/80">$</span>
              {phase === "running" ? (
                <span className="inline-flex items-center gap-1.5 text-white/60">
                  <Loader2 className="size-3 animate-spin" />
                  deploying…
                </span>
              ) : (
                <span className="inline-block h-3.5 w-1.5 animate-blink bg-white/70" />
              )}
            </div>
          )}

          {done && (
            <div className="mt-2 flex items-center gap-2 text-white/40">
              <span className="text-white/70">$</span>
              <span className={cn("inline-block h-3.5 w-1.5 animate-blink bg-white/60")} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
