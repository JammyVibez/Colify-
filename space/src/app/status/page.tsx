import Link from "next/link";
import type { Metadata } from "next";
import { Activity, ArrowLeft, CheckCircle2, CircleAlert, Clock3 } from "lucide-react";
import { getPlatformStatus } from "@/lib/data";
import { SpaceLogo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { formatRelativeTime, humanize } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Status",
  description: "Live health of the Space control plane, database, cache, and deployment queue.",
  alternates: { canonical: "/status" },
};
export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const status = await getPlatformStatus();
  const operational = status?.status === "operational";
  const components = status?.components ?? [];

  return (
    <main className="relative min-h-screen overflow-hidden bg-background px-5 py-10 sm:px-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(161,161,170,0.12),transparent_65%)]" />
      <div className="relative mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Space home">
            <SpaceLogo />
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-1 px-3 py-1.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Console
          </Link>
        </div>

        <section className="mt-14 text-center">
          <span
            className={`mx-auto flex size-14 items-center justify-center rounded-2xl border ${
              operational
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                : "border-amber-500/30 bg-amber-500/10 text-amber-400"
            }`}
          >
            {operational ? <CheckCircle2 className="size-6" /> : <CircleAlert className="size-6" />}
          </span>
          <h1 className="mt-5 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            {status ? (operational ? "All systems operational" : "Degraded performance") : "Status unavailable"}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
            {status
              ? "Live health of the Space control plane, database, and deployment queue."
              : "Space could not reach the status endpoint. The API may be restarting."}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Badge variant={operational ? "success" : status ? "warning" : "danger"}>
              <span
                className={`mr-1.5 size-1.5 rounded-full ${
                  operational ? "animate-pulse bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {status ? humanize(status.status) : "unknown"}
            </Badge>
            {status?.version ? <Badge variant="outline">v{status.version}</Badge> : null}
            {status?.updated_at ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock3 className="size-3" />
                checked {formatRelativeTime(status.updated_at)}
              </span>
            ) : null}
          </div>
        </section>

        <section className="mt-10 overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 className="flex items-center gap-2 text-[13.5px] font-semibold tracking-tight">
              <Activity className="size-3.5" />
              Components
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {components.length} services
            </span>
          </div>
          <div className="divide-y divide-border/60">
            {components.length === 0 ? (
              <p className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">
                No component data returned.
              </p>
            ) : (
              components.map((component) => {
                const healthy = component.status === "operational";
                return (
                  <div key={component.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className={`size-2 rounded-full ${healthy ? "bg-emerald-400" : "bg-amber-400"}`} />
                      <p className="text-[13px]">{component.name}</p>
                    </div>
                    <Badge variant={healthy ? "success" : "warning"}>{humanize(component.status)}</Badge>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <p className="mt-6 text-center text-[11px] text-muted-foreground">
          Refreshes on every load. For incident history, contact support from the console.
        </p>
      </div>
    </main>
  );
}
