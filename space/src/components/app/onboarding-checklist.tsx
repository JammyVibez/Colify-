import Link from "next/link";
import { ArrowRight, Check, Circle, Database, FolderPlus, Rocket, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const steps = [
  {
    id: "project",
    title: "Create a project",
    description: "Projects group environments and every resource in them.",
    href: "/projects",
    action: "New project",
    icon: FolderPlus,
  },
  {
    id: "deploy",
    title: "Deploy an application",
    description: "Connect a Git repository and Space builds it automatically.",
    href: "/deploy",
    action: "Deploy app",
    icon: Rocket,
  },
  {
    id: "database",
    title: "Add a database",
    description: "Postgres, Redis, MySQL, and more with private networking.",
    href: "/databases",
    action: "Add database",
    icon: Database,
  },
  {
    id: "team",
    title: "Invite a teammate",
    description: "Share the workspace with roles and an audit trail.",
    href: "/team",
    action: "Invite",
    icon: UserPlus,
  },
] as const;

export function OnboardingChecklist({
  completed,
}: {
  completed: { project: boolean; deploy: boolean; database: boolean; team: boolean };
}) {
  const done = steps.filter((step) => completed[step.id]).length;
  const percent = Math.round((done / steps.length) * 100);

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">Get to your first deploy</h2>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            Four short steps. Most teams finish in under five minutes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-foreground transition-[width] duration-700"
              style={{ width: `${percent}%` }}
            />
          </div>
          <Badge variant={done === steps.length ? "success" : "outline"}>
            {done}/{steps.length}
          </Badge>
        </div>
      </div>
      <div className="grid divide-y divide-border/60 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {steps.map((step) => {
          const complete = completed[step.id];
          return (
            <div key={step.id} className="flex flex-col gap-3 p-5">
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg border",
                    complete
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : "border-border bg-surface-1 text-muted-foreground",
                  )}
                >
                  {complete ? <Check className="size-4" /> : <step.icon className="size-4" />}
                </span>
                <p className="text-[13px] font-medium">{step.title}</p>
              </div>
              <p className="min-h-[2.4em] text-[11.5px] leading-relaxed text-muted-foreground">
                {step.description}
              </p>
              {complete ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <Circle className="size-2 fill-current" />
                  Complete
                </span>
              ) : (
                <Button asChild variant="outline" size="sm" className="w-fit">
                  <Link href={step.href}>
                    {step.action}
                    <ArrowRight className="size-3" />
                  </Link>
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
