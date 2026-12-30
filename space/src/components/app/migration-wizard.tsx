"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, CloudDownload, Loader2, Rocket, ScanSearch, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MigrationPlan } from "@/lib/types";
import { cn } from "@/lib/utils";

const PROVIDERS = [
  { id: "vercel", label: "Vercel", hint: "Next.js, static, serverless" },
  { id: "render", label: "Render", hint: "Web services and workers" },
  { id: "railway", label: "Railway", hint: "Compose, databases, volumes" },
  { id: "heroku", label: "Heroku", hint: "Buildpacks and add-ons" },
  { id: "github", label: "GitHub", hint: "Any Git repository" },
];

export function MigrationWizard() {
  const [provider, setProvider] = React.useState("vercel");
  const [repo, setRepo] = React.useState("");
  const [branch, setBranch] = React.useState("main");
  const [plan, setPlan] = React.useState<MigrationPlan | null>(null);
  const [runUuid, setRunUuid] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [deploying, setDeploying] = React.useState(false);
  const [result, setResult] = React.useState<{ application_uuid: string; deployment_uuid: string; env_imported?: number } | null>(null);
  const [envText, setEnvText] = React.useState("");

  async function inspect() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/coolify/space/ops/migrations/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, repo, branch }),
      });
      const body = (await res.json()) as { uuid?: string; plan?: MigrationPlan; message?: string; error?: string };
      if (!res.ok || !body.plan) throw new Error(body.error || body.message || "Could not inspect the repository.");
      setPlan(body.plan);
      setRunUuid(body.uuid ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not inspect the repository.");
    } finally {
      setLoading(false);
    }
  }

  async function deploy() {
    if (!runUuid) return;
    setDeploying(true);
    try {
      const res = await fetch(`/api/coolify/space/ops/migrations/${encodeURIComponent(runUuid)}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ env: envText }),
      });
      const body = (await res.json()) as {
        application_uuid?: string;
        deployment_uuid?: string;
        env_imported?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok || !body.application_uuid) throw new Error(body.error || body.message || "Could not start the migration.");
      setResult({
        application_uuid: body.application_uuid,
        deployment_uuid: body.deployment_uuid ?? "",
        env_imported: body.env_imported ?? 0,
      });
      toast.success("Migration app created and deploy queued");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start the migration.");
    } finally {
      setDeploying(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
            <CloudDownload className="size-3.5" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">Import a project</h2>
            <p className="text-[12px] text-muted-foreground">Move from another platform without rebuilding by hand.</p>
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {PROVIDERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setProvider(item.id)}
              className={cn(
                "rounded-xl border p-3 text-left transition-all",
                provider === item.id
                  ? "border-foreground/40 bg-surface-2 shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset]"
                  : "border-border bg-surface-1 hover:border-foreground/20",
              )}
            >
              <p className="text-[12.5px] font-medium">{item.label}</p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">{item.hint}</p>
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="migration-repo">Repository</Label>
            <Input
              id="migration-repo"
              placeholder="owner/repo or https://github.com/owner/repo"
              value={repo}
              onChange={(event) => setRepo(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="migration-branch">Branch</Label>
            <Input id="migration-branch" value={branch} onChange={(event) => setBranch(event.target.value)} />
          </div>
          <Button onClick={() => void inspect()} disabled={loading || !repo.trim()}>
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <ScanSearch className="size-3.5" />}
            Inspect repository
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        {!plan ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl border border-border bg-surface-1">
              <Rocket className="size-5 text-muted-foreground" />
            </span>
            <h2 className="mt-4 text-[15px] font-semibold tracking-tight">A plan before a deploy</h2>
            <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">
              Space reads the repository, detects the framework and build pack, and lists the steps that need a human.
            </p>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Migration plan</p>
                <h2 className="mt-1 text-[16px] font-semibold tracking-tight">{plan.repo}</h2>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {String(plan.detected.framework_label ?? "Auto detect")} · {plan.suggested.build_pack} · port {plan.suggested.port}
                </p>
              </div>
              <Badge variant="primary">{plan.provider}</Badge>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface-1 p-3">
                <p className="text-[10.5px] text-muted-foreground">Build command</p>
                <p className="mt-1 truncate font-mono text-[11.5px]">{plan.suggested.build_command || "auto"}</p>
              </div>
              <div className="rounded-xl border border-border bg-surface-1 p-3">
                <p className="text-[10.5px] text-muted-foreground">Start command</p>
                <p className="mt-1 truncate font-mono text-[11.5px]">{plan.suggested.start_command || "auto"}</p>
              </div>
            </div>

            <ol className="mt-4 space-y-2">
              {plan.steps.map((step, index) => (
                <li key={step} className="flex gap-2.5 text-[12.5px]">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-border bg-surface-1 font-mono text-[10px]">
                    {index + 1}
                  </span>
                  <span className="text-muted-foreground">{step}</span>
                </li>
              ))}
            </ol>

            {plan.warnings.length > 0 ? (
              <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-3">
                {plan.warnings.map((warning) => (
                  <p key={warning} className="flex gap-2 text-[11.5px] text-amber-200/90">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                    {warning}
                  </p>
                ))}
              </div>
            ) : null}

            {result ? (
              <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
                <p className="flex items-center gap-2 text-[12.5px] font-medium text-emerald-300">
                  <Check className="size-4" />
                  App created and deploy queued
                </p>
                {result.env_imported ? (
                  <p className="mt-1 text-[11.5px] text-emerald-200/80">
                    Imported {result.env_imported} environment variable{result.env_imported === 1 ? "" : "s"} from the
                    source project.
                  </p>
                ) : null}
                <Button asChild size="sm" variant="outline" className="mt-3">
                  <Link href={`/applications/${result.application_uuid}`}>
                    Open application
                    <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-1.5">
                  <Label htmlFor="migration-env">Environment variables from the source (optional)</Label>
                  <textarea
                    id="migration-env"
                    value={envText}
                    onChange={(event) => setEnvText(event.target.value)}
                    placeholder={"DATABASE_URL=postgres://...\nSTRIPE_SECRET_KEY=sk_live_...\nNEXT_PUBLIC_APP_URL=https://..."}
                    spellCheck={false}
                    rows={5}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-[11.5px] leading-relaxed outline-none focus:border-foreground/30"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Paste the `.env` from Vercel, Render, Railway, or Heroku. Space creates each key before the first
                    deploy, so the app starts with its real configuration.
                  </p>
                </div>
                <Button className="mt-3 w-full" onClick={() => void deploy()} disabled={deploying || !runUuid}>
                {deploying ? <Loader2 className="size-3.5 animate-spin" /> : <Rocket className="size-3.5" />}
                  Create app and deploy
                </Button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
