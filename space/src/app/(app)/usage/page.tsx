import Link from "next/link";
import { Activity, ArrowRight, Boxes, Database, FolderKanban, Server, Sparkles, Timer, TrendingUp } from "lucide-react";
import { getCost, getUsage } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ErrorNotice } from "@/components/app/error-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCompactNumber, pct } from "@/lib/utils";
import { CostPanel } from "@/components/app/cost-panel";

export const metadata = { title: "Usage" };

function UsageBar({ label, used, limit, icon: Icon }: { label: string; used: number; limit: number | null; icon: typeof Boxes }) {
  const percent = pct(used, limit);
  const tone = percent >= 90 ? "bg-rose-400" : percent >= 70 ? "bg-amber-400" : "bg-foreground";
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
            <Icon className="size-3.5" />
          </span>
          <p className="text-[13px] font-medium">{label}</p>
        </div>
        <p className="font-mono text-[11px] text-muted-foreground">
          {used} / {limit ?? "∞"}
        </p>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className={`h-full rounded-full transition-[width] duration-700 ${tone}`}
          style={{ width: `${limit ? percent : used > 0 ? 8 : 0}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        {limit ? `${Math.max(0, limit - used)} remaining on ${label.toLowerCase()}` : "Unlimited on your plan"}
      </p>
    </div>
  );
}

export default async function UsagePage() {
  const [{ usage, ok, error }, { cost }] = await Promise.all([getUsage(), getCost()]);

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Usage"
        description="What your workspace consumes, how deployments perform, and what your plan includes."
        actions={
          <>
            {usage ? <Badge variant="primary">{usage.plan_label} plan</Badge> : null}
            <Button asChild size="sm" variant="outline">
              <Link href="/billing">
                Manage plan
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </>
        }
      />

      {!ok || !usage ? <ErrorNotice message={error ?? "Usage is unavailable."} className="mb-5" /> : null}

      {usage ? (
        <div className="space-y-5">
          <CostPanel initial={cost} canEdit />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <UsageBar label="Applications" used={usage.usage.applications} limit={usage.limits.applications} icon={Boxes} />
            <UsageBar label="Projects" used={usage.usage.projects} limit={usage.limits.projects} icon={FolderKanban} />
            <UsageBar label="Databases" used={usage.usage.databases} limit={null} icon={Database} />
            <UsageBar label="Services" used={usage.usage.services} limit={null} icon={Sparkles} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <section className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                    <TrendingUp className="size-4" />
                    Deployment performance
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                    Last {usage.deployments.window_days} days across this workspace.
                  </p>
                </div>
                <Badge variant={usage.deployments.failed > 0 ? "warning" : "success"}>
                  {usage.deployments.success_rate === null ? "No deploys" : `${usage.deployments.success_rate}% success`}
                </Badge>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-surface-1 p-4">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">Deployments</p>
                  <p className="mt-1.5 text-2xl font-semibold tabular-nums">{formatCompactNumber(usage.deployments.total)}</p>
                </div>
                <div className="rounded-xl border border-border bg-surface-1 p-4">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">Successful</p>
                  <p className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-400">
                    {formatCompactNumber(usage.deployments.successful)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface-1 p-4">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">Failed</p>
                  <p className="mt-1.5 text-2xl font-semibold tabular-nums text-rose-400">
                    {formatCompactNumber(usage.deployments.failed)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl border border-border bg-surface-1 px-4 py-3 text-[12.5px]">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Timer className="size-3.5" />
                  Build time
                </span>
                <span className="font-mono">{usage.deployments.build_minutes.toFixed(1)} min</span>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                <Activity className="size-4" />
                Workspace footprint
              </h2>
              <dl className="mt-4 space-y-3 text-[12.5px]">
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                  <dt className="flex items-center gap-2 text-muted-foreground"><Server className="size-3.5" /> Servers</dt>
                  <dd className="font-mono">{usage.usage.servers}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                  <dt className="flex items-center gap-2 text-muted-foreground"><Database className="size-3.5" /> Databases</dt>
                  <dd className="font-mono">{usage.usage.databases}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-border/60 pb-3">
                  <dt className="flex items-center gap-2 text-muted-foreground"><Sparkles className="size-3.5" /> Services</dt>
                  <dd className="font-mono">{usage.usage.services}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="flex items-center gap-2 text-muted-foreground"><Boxes className="size-3.5" /> Applications</dt>
                  <dd className="font-mono">{usage.usage.applications}</dd>
                </div>
              </dl>
              <div className="mt-5 rounded-xl border border-border bg-surface-1 px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
                {usage.price === null
                  ? "Custom contract. Talk to us about limits and support."
                  : `$${usage.price} / ${usage.period}. Upgrade any time; usage is prorated.`}
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
