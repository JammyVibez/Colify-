"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

const faqs = [
  {
    q: "What powers Space behind the scenes?",
    a: "Space is a complete hosting platform. It builds your app, runs it in isolated containers, manages databases and domains, and gives you live logs and deployment history in one fast interface.",
  },
  {
    q: "Can I host apps on my own servers?",
    a: "Yes. Databases and services run next to your apps in the same workspace, with backups and connection details on one page.",
  },
  {
    q: "How fast is a deploy?",
    a: "Warm builds reuse the cache, so a small change finishes quickly: fetch, build, health check, then a zero-downtime traffic switch. Cold builds take longer. Every deploy shows its real status and logs in the dashboard.",
  },
  {
    q: "Do pull requests get preview environments?",
    a: "Yes. Space shows preview deployments for branches and pull requests alongside production deployments, with logs and status.",
  },
  {
    q: "How do I connect Space to my instance?",
    a: "Create a Space account with your email and a password. Your session stays in a secure, http-only cookie on Space servers. Space has no demo mode and no sample data.",
  },
  {
    q: "What happens to my data and secrets?",
    a: "Your environment variables, keys, and database credentials stay on your instance. Space only reads what the API returns and never stores your secrets in the browser.",
  },
  {
    q: "Can I move between plans later?",
    a: "Yes. Start self-hosted for free, and move to Pro or Scale whenever you want more seats or a managed setup. There is no lock-in.",
  },
];

export function FAQ() {
  const [open, setOpen] = React.useState<number | null>(0);

  return (
    <section id="faq" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <Reveal>
            <Badge variant="primary" className="mb-4">
              Questions
            </Badge>
            <h2 className="text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              Answers, <span className="text-gradient-brand">without the fluff</span>
            </h2>
            <p className="mt-4 max-w-sm text-pretty text-[15px] leading-relaxed text-muted-foreground">
              Everything you need to know about how Space connects to your
              managed server.
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="space-y-2.5">
              {faqs.map((faq, i) => {
                const isOpen = open === i;
                return (
                  <div
                    key={faq.q}
                    className={cn(
                      "overflow-hidden rounded-2xl border transition-colors duration-300",
                      isOpen
                        ? "border-primary/35 bg-card"
                        : "border-border bg-card/60 hover:border-foreground/15",
                    )}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? null : i)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    >
                      <span className="text-[14.5px] font-medium tracking-tight">{faq.q}</span>
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors",
                          isOpen
                            ? "border-primary/40 bg-primary/15 text-foreground"
                            : "border-border bg-surface-1 text-muted-foreground",
                        )}
                      >
                        {isOpen ? <Minus className="size-3.5" /> : <Plus className="size-3.5" />}
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <p className="px-5 pb-5 pr-12 text-[13.5px] leading-relaxed text-muted-foreground">
                            {faq.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
