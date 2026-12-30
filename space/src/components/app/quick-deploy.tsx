"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Container, GitBranch, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";

const ideas = [
  "github.com/vercel/next.js",
  "github.com/laravel/laravel",
  "github.com/docker/welcome-to-docker",
];

function normalizeRepo(input: string) {
  const value = input.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[\w.-]+\/[\w.-]+$/.test(value)) return `https://github.com/${value}`;
  return `https://${value}`;
}

export function QuickDeploy() {
  const router = useRouter();
  const [repo, setRepo] = React.useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = normalizeRepo(repo);
    router.push(normalized ? `/deploy?repo=${encodeURIComponent(normalized)}` : "/deploy");
  };

  return (
    <div className="relative mb-5 overflow-hidden rounded-2xl border border-border bg-card p-4 backdrop-blur-xl sm:mb-7 sm:p-5">
      <div className="pointer-events-none absolute -left-10 -top-16 size-44 rounded-full bg-primary/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 right-10 size-44 rounded-full bg-zinc-500/10 blur-3xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-cosmic text-white shadow-[0_10px_24px_-8px_rgba(161,161,170,0.85)]">
            <Rocket className="size-4.5" />
          </span>
          <div>
            <p className="text-[15px] font-semibold tracking-tight">Launch something new</p>
            <p className="text-xs text-muted-foreground">
              Paste a public Git repository. Space creates the app and queues the build.
            </p>
          </div>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-border bg-surface-1 px-2.5 py-1 text-[11px] text-muted-foreground sm:inline-flex">
          <GitBranch className="size-3" />
          Git repository
        </span>
      </div>

      <form onSubmit={submit} className="relative mt-3.5 flex flex-col gap-2 sm:mt-4 sm:flex-row">
        <div className="relative flex-1">
          <GitBranch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            placeholder="github.com/you/your-app or your-app"
            aria-label="Git repository URL"
            spellCheck={false}
            className="h-11 w-full rounded-xl border border-input bg-surface-1 pl-10 pr-3.5 text-sm text-foreground shadow-[0_1px_0_rgba(255,255,255,0.04)_inset] outline-none transition-all placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-ring/25"
          />
        </div>
        <Button type="submit" size="lg" className="h-11 shrink-0">
          Continue
          <ArrowRight className="size-4" />
        </Button>
      </form>

      <div className="relative mt-3 flex items-center gap-2 text-[11.5px] text-muted-foreground">
        <span className="shrink-0 text-muted-foreground/70">Try:</span>
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible">
          {ideas.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setRepo(idea)}
              className="shrink-0 rounded-lg border border-border bg-surface-1 px-2 py-1 font-mono text-[10.5px] transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {idea.replace("github.com/", "")}
            </button>
          ))}
        </div>
        <Link
          href="/deploy?source=docker"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface-1 px-2 py-1 text-[10.5px] transition-colors hover:border-primary/40 hover:text-foreground"
        >
          <Container className="size-3" />
          <span className="sm:hidden">Docker</span>
          <span className="hidden sm:inline">Deploy a Docker image</span>
        </Link>
      </div>
    </div>
  );
}
