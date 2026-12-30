"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Globe2,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { ApplicationDomains, DomainsOverview } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Props = {
  initial: DomainsOverview;
};

function statusIcon(status: string) {
  if (status === "live") return <CheckCircle2 className="size-3.5 text-emerald-400" />;
  if (status === "pending" || status === "unchecked")
    return <Clock3 className="size-3.5 text-amber-400" />;
  if (status === "warning") return <AlertTriangle className="size-3.5 text-amber-400" />;
  if (status === "error") return <XCircle className="size-3.5 text-rose-400" />;
  return <AlertTriangle className="size-3.5 text-rose-400" />;
}

function statusLabel(status: string): string {
  return (
    {
      live: "Live",
      pending: "Pending DNS",
      unchecked: "Not checked",
      action_required: "Action required",
      warning: "Warning",
      error: "Unreachable",
    }[status] ?? status
  );
}

export function DomainsOverviewView({ initial }: Props) {
  const [data, setData] = React.useState(initial);
  const [checking, setChecking] = React.useState(false);

  const checkAll = async () => {
    if (checking) return;
    setChecking(true);
    try {
      await Promise.allSettled(
        data.applications.map((application) =>
          fetch(
            `/api/coolify/space/applications/${encodeURIComponent(application.application.uuid)}/domains/verify`,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
          ),
        ),
      );
      const res = await fetch("/api/coolify/space/domains", { cache: "no-store" });
      const body = (await res.json()) as DomainsOverview & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not check domains.");
      setData(body);
      toast.success("Domains checked", {
        description: `${body.summary.live} live · ${body.summary.pending} pending · ${body.summary.action_required} need action.`,
      });
    } catch (err) {
      toast.error("Check failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Domains", data.summary.domains, "text-foreground"],
          ["Live", data.summary.live, "text-emerald-400"],
          ["Pending", data.summary.pending, "text-amber-400"],
          ["Action", data.summary.action_required, "text-rose-400"],
        ].map(([label, value, tone]) => (
          <div key={String(label)} className="rounded-2xl border border-border bg-card p-4">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
              {label}
            </p>
            <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums", tone)}>{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          {data.summary.applications} application{data.summary.applications === 1 ? "" : "s"} with
          public routing.
        </p>
        <Button variant="outline" size="sm" onClick={() => void checkAll()} disabled={checking}>
          {checking ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          Check all domains
        </Button>
      </div>

      {data.applications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <Globe2 className="size-7 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">No domains yet</p>
          <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">
            Deploy an application and add a domain from its Domains tab.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/deploy">
              Deploy an application
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {data.applications.map((application) => (
            <ApplicationDomainsCard key={application.application.uuid} application={application} />
          ))}
        </div>
      )}
    </div>
  );
}

function ApplicationDomainsCard({ application }: { application: ApplicationDomains }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
            <Globe2 className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold">{application.application.name}</p>
            <p className="truncate font-mono text-[10px] text-muted-foreground">
              {application.application.uuid}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{application.summary.total} domains</Badge>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/applications/${application.application.uuid}`}>
              Open
              <ArrowRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>
      {application.domains.length === 0 ? (
        <p className="px-5 py-6 text-[12.5px] text-muted-foreground">
          No domain attached to this application.
        </p>
      ) : (
        <div className="divide-y divide-border/60">
          {application.domains.map((domain) => (
            <div
              key={domain.host || domain.domain}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
            >
              <div className="flex min-w-0 items-center gap-2">
                {statusIcon(domain.overall)}
                <a
                  href={domain.url || undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate font-mono text-[12px] hover:underline"
                >
                  {domain.host || domain.domain}
                </a>
                {domain.is_primary && (
                  <Badge variant="primary" className="text-[9.5px]">
                    Primary
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10.5px] text-muted-foreground">
                  {domain.dns.expected_ip ? `→ ${domain.dns.expected_ip}` : "No target IP"}
                </span>
                <Badge
                  variant={
                    domain.overall === "live"
                      ? "success"
                      : domain.overall === "pending" || domain.overall === "unchecked"
                        ? "warning"
                        : "danger"
                  }
                >
                  {statusLabel(domain.overall)}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
