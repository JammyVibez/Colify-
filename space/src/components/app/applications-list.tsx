"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, GitBranch, Rocket, Search, SlidersHorizontal } from "lucide-react";
import type { Application } from "@/lib/types";
import { resourceState } from "@/lib/status";
import { hostnameFromUrl } from "@/lib/utils";
import { TimeAgo } from "./time-ago";
import { ResourceIcon } from "@/components/app/resource-icon";
import { ResourceStatusBadge } from "@/components/app/status-badge";
import { ApiActionButton } from "@/components/app/api-action-button";
import { EmptyState } from "@/components/app/empty-state";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Filter = "all" | "running" | "stopped";

export function ApplicationsList({ apps }: { apps: Application[] }) {
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<Filter>("all");

  const filtered = React.useMemo(() => {
    return apps.filter((app) => {
      const state = resourceState(app.status);
      if (filter === "running" && state !== "running") return false;
      if (filter === "stopped" && state !== "stopped") return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        app.name.toLowerCase().includes(q) ||
        (app.description ?? "").toLowerCase().includes(q) ||
        (app.git_repository ?? "").toLowerCase().includes(q) ||
        (app.fqdn ?? "").toLowerCase().includes(q)
      );
    });
  }, [apps, filter, query]);

  const counts = React.useMemo(
    () => ({
      all: apps.length,
      running: apps.filter((a) => resourceState(a.status) === "running").length,
      stopped: apps.filter((a) => resourceState(a.status) === "stopped").length,
    }),
    [apps],
  );

  if (apps.length === 0) {
    return (
      <EmptyState
        icon={Rocket}
        title="No applications yet"
        description="Deploy your first app from a Git repository. Space detects the stack and ships it in seconds."
        actionHref="/deploy"
        actionLabel="Deploy an app"
      />
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search applications…"
            className="pl-10"
            aria-label="Search applications"
          />
        </div>
        <div className="inline-flex items-center gap-1 self-start rounded-xl border border-border bg-surface-1 p-1 text-[12px] sm:self-auto">
          <SlidersHorizontal className="ml-2 mr-1 size-3.5 text-muted-foreground" />
          {(
            [
              { id: "all", label: "All", count: counts.all },
              { id: "running", label: "Running", count: counts.running },
              { id: "stopped", label: "Stopped", count: counts.stopped },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                "relative rounded-lg px-3 py-1.5 font-medium transition-colors",
                filter === tab.id
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {filter === tab.id && (
                <motion.span
                  layoutId="apps-filter-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-lg border border-border bg-surface-3"
                />
              )}
              <span className="relative">
                {tab.label}
                <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">
                  {tab.count}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center text-sm text-muted-foreground">
          No applications match your filters.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((app, i) => {
              const domain = hostnameFromUrl(app.fqdn);
              return (
                <motion.article
                  key={app.uuid}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.3, delay: Math.min(i * 0.03, 0.2) }}
                  whileHover={{ y: -3 }}
                  className="card-glow group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 backdrop-blur-xl"
                >
                  <div className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-primary/10 blur-3xl" />
                  <div className="relative flex items-start justify-between gap-3">
                    <ResourceIcon type={app.build_pack === "android" ? "android" : "application"} size="lg" />
                    <ResourceStatusBadge status={app.status} />
                  </div>

                  <div className="relative mt-4 min-w-0">
                    <Link
                      href={`/applications/${app.uuid}`}
                      className="line-clamp-2 break-words text-[16px] font-semibold tracking-tight transition-colors hover:text-foreground"
                    >
                      {app.name}
                    </Link>
                    <p className="mt-1 line-clamp-1 text-[13px] text-muted-foreground">
                      {app.description || "No description"}
                    </p>
                  </div>

                  <div className="relative mt-4 flex-1 space-y-2">
                    {domain ? (
                      <a
                        href={app.fqdn?.startsWith("http") ? app.fqdn : `https://${domain}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 rounded-xl border border-border bg-surface-1 px-3 py-2 font-mono text-[11.5px] text-foreground/80 transition-colors hover:bg-surface-2"
                      >
                        <span className="truncate">{domain}</span>
                        <ExternalLink className="ml-auto size-3 shrink-0" />
                      </a>
                    ) : (
                      <div className="rounded-xl border border-dashed border-border px-3 py-2 font-mono text-[11.5px] text-muted-foreground">
                        No domain attached
                      </div>
                    )}
                    {(app.git_repository || app.git_branch) && (
                      <p className="flex items-center gap-2 truncate px-1 font-mono text-[11px] text-muted-foreground">
                        <GitBranch className="size-3 shrink-0" />
                        <span className="truncate">
                          {app.git_repository?.replace(/^https?:\/\/(www\.)?/, "") || "repo"}
                          {app.git_branch ? ` · ${app.git_branch}` : ""}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Badge variant="outline" className="font-mono text-[10px] uppercase">
                        {app.build_pack || "auto"}
                      </Badge>
                      <TimeAgo
                        value={app.updated_at ?? app.created_at}
                        className="hidden truncate text-[11px] text-muted-foreground xl:inline"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ApiActionButton
                        endpoint="deploy"
                        body={{ uuid: app.uuid }}
                        successTitle={`Deploy queued for ${app.name}`}
                        pendingLabel="Queuing"
                        variant="default"
                        size="xs"
                      >
                        <Rocket className="size-3.5" />
                        Deploy
                      </ApiActionButton>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
