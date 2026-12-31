"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Ban,
  Boxes,
  CheckCircle2,
  Loader2,
  Search,
  ShieldAlert,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AdminMaintenancePanel } from "@/components/app/admin-maintenance-panel";
import { ConfirmAction } from "@/components/app/confirm-action";
import { ErrorNotice } from "@/components/app/error-notice";
import { DeployStatusBadge, ResourceStatusBadge } from "@/components/app/status-badge";
import { VpsHealthPanel } from "@/components/app/vps-health-panel";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { AdminOverview, PlanId, VpsHealth } from "@/lib/types";

type Props = {
  overview: AdminOverview | null;
  error: string | null;
  vps: VpsHealth | null;
  vpsError: string | null;
};

const planOptions: { id: PlanId; label: string }[] = [
  { id: "free", label: "Free" },
  { id: "pro", label: "Pro" },
  { id: "enterprise", label: "Enterprise" },
];

const statusOptions = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "suspended", label: "Suspended" },
] as const;

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

export function AdminView({ overview, error, vps, vpsError }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<number | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [planFilter, setPlanFilter] = React.useState<PlanId | "all">("all");
  const [statusFilter, setStatusFilter] = React.useState<(typeof statusOptions)[number]["id"]>("all");
  const [deletedProjects, setDeletedProjects] = React.useState<string[]>([]);
  const [refreshing, startRefresh] = React.useTransition();

  const refresh = React.useCallback(
    () => startRefresh(() => router.refresh()),
    [router, startRefresh],
  );

  if (!overview) {
    return (
      <ErrorNotice
        message={error || "The admin overview is not available for this account."}
      />
    );
  }

  const updateUser = async (id: number, payload: { plan?: PlanId; suspended?: boolean }) => {
    setPendingId(id);
    setActionError(null);
    try {
      const res = await fetch(`/api/coolify/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        throw new Error(body.error || body.message || "Could not update the account.");
      }
      toast.success("Account updated");
      refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setActionError(message);
      toast.error("Update failed", { description: message });
    } finally {
      setPendingId(null);
    }
  };

  const totals = overview.totals;
  const stats = [
    {
      label: "Accounts",
      value: totals.users,
      hint: `${totals.suspended} suspended`,
      icon: Users,
      href: "/team",
      iconClass: "from-violet-500/20 text-violet-600 dark:text-violet-300",
    },
    {
      label: "Applications",
      value: totals.applications,
      hint: `${totals.projects} projects`,
      icon: Activity,
      href: "/applications",
      iconClass: "from-sky-500/20 text-sky-600 dark:text-sky-300",
    },
    {
      label: "Deployments",
      value: totals.deployments,
      hint: `${totals.failed_deployments} failed`,
      icon: totals.failed_deployments > 0 ? TriangleAlert : CheckCircle2,
      href: "/deployments",
      iconClass:
        totals.failed_deployments > 0
          ? "from-amber-500/20 text-amber-600 dark:text-amber-300"
          : "from-emerald-500/20 text-emerald-600 dark:text-emerald-300",
    },
    {
      label: "Teams",
      value: totals.teams,
      hint: "workspaces",
      icon: ShieldAlert,
      href: "/team",
      iconClass: "from-fuchsia-500/20 text-fuchsia-600 dark:text-fuchsia-300",
    },
  ];

  const needle = query.trim().toLowerCase();
  const filteredUsers = overview.users.filter((user) => {
    const matchesQuery =
      !needle || `${user.name} ${user.email}`.toLowerCase().includes(needle);
    const matchesPlan = planFilter === "all" || user.plan === planFilter;
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "suspended" ? user.suspended : !user.suspended);
    return matchesQuery && matchesPlan && matchesStatus;
  });

  const visibleProjects = (overview.projects ?? []).filter(
    (project) => !deletedProjects.includes(project.uuid),
  );

  return (
    <div className="space-y-5">
      {actionError && <ErrorNotice message={actionError} />}

      <VpsHealthPanel
        health={vps}
        error={vpsError}
        onRefresh={refresh}
        refreshing={refreshing}
      />

      <AdminMaintenancePanel />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="group block">
            <Card className="relative overflow-hidden transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-foreground/20 group-hover:shadow-[0_28px_70px_-40px_rgba(0,0,0,0.7)]">
              <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-border" />
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    {stat.label}
                  </p>
                  <span
                    className={cn(
                      "flex size-8 items-center justify-center rounded-xl border border-border/70 bg-surface-2 transition-transform duration-300 group-hover:scale-105",
                      stat.iconClass,
                    )}
                  >
                    <stat.icon className="size-4" />
                  </span>
                </div>
                <p className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.04em] tabular-nums">
                  {stat.value.toLocaleString("en-US")}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11.5px] text-muted-foreground">{stat.hint}</p>
                  <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">Accounts</h2>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                Set a plan or suspend an account that breaks the rules.
              </p>
            </div>
            <Badge variant="outline">{filteredUsers.length} shown</Badge>
          </div>

          <div className="mt-4 flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name or email"
                aria-label="Search accounts"
                className="h-9 pl-9 text-[12.5px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter accounts by plan"
                value={planFilter}
                onChange={(event) => setPlanFilter(event.target.value as PlanId | "all")}
                className="h-9 rounded-xl border border-input bg-surface-1 px-2.5 text-[12px] outline-none transition-colors focus-visible:border-primary/60"
              >
                <option value="all">All plans</option>
                {planOptions.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.label}
                  </option>
                ))}
              </select>
              <div className="flex h-9 items-center rounded-xl border border-border bg-surface-1 p-0.5">
                {statusOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setStatusFilter(option.id)}
                    aria-pressed={statusFilter === option.id}
                    className={cn(
                      "h-7 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors",
                      statusFilter === option.id
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-border/70 text-[11px] uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 font-medium">Account</th>
                  <th className="pb-2 font-medium">Plan</th>
                  <th className="pb-2 font-medium">Apps</th>
                  <th className="pb-2 font-medium">Joined</th>
                  <th className="pb-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="group transition-colors hover:bg-surface-1/60">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-surface-2 font-mono text-[10px] font-semibold text-foreground/80">
                          {initials(user.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {user.name}
                            {user.is_admin && (
                              <Badge variant="outline" className="ml-2">
                                owner
                              </Badge>
                            )}
                          </p>
                          <p className="truncate text-[11.5px] text-muted-foreground">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Plan for ${user.email}`}
                        value={user.plan}
                        disabled={user.is_admin || pendingId === user.id}
                        onChange={(e) =>
                          void updateUser(user.id, { plan: e.target.value as PlanId })
                        }
                        className="h-8 rounded-lg border border-input bg-surface-1 px-2 text-[12.5px] outline-none transition-colors focus-visible:border-primary/60 disabled:opacity-50"
                      >
                        {planOptions.map((plan) => (
                          <option key={plan.id} value={plan.id}>
                            {plan.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[12px] text-muted-foreground">
                      {user.applications}
                    </td>
                    <td className="py-3 pr-4 text-[12px] text-muted-foreground">
                      {user.created_at ? formatRelativeTime(user.created_at) : "—"}
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {user.is_admin ? (
                          <Badge variant="success">Active</Badge>
                        ) : user.suspended ? (
                          <Badge variant="danger">Suspended</Badge>
                        ) : (
                          <Badge variant="success">Active</Badge>
                        )}
                        {!user.is_admin && (
                          <Button
                            type="button"
                            size="sm"
                            variant={user.suspended ? "secondary" : "outline"}
                            disabled={pendingId === user.id}
                            onClick={() =>
                              void updateUser(user.id, { suspended: !user.suspended })
                            }
                            className="opacity-100"
                          >
                            {pendingId === user.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : user.suspended ? (
                              <CheckCircle2 className="size-3.5" />
                            ) : (
                              <Ban className="size-3.5" />
                            )}
                            {user.suspended ? "Restore" : "Suspend"}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredUsers.length === 0 && (
              <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center text-[12.5px] text-muted-foreground">
                No accounts match those filters.
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                <Boxes className="size-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Projects</h2>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                  Delete a project and everything it deployed from the server.
                </p>
              </div>
            </div>
            <Badge variant="outline">{visibleProjects.length} shown</Badge>
          </div>

          {visibleProjects.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            <div className="mt-2 divide-y divide-border/60">
              {visibleProjects.map((project) => (
                <div key={project.uuid} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/projects/${project.uuid}`}
                      className="truncate text-[13px] font-medium hover:underline"
                    >
                      {project.name}
                    </Link>
                    <p className="truncate text-[11.5px] text-muted-foreground">
                      {project.owner || "no owner"} · {project.applications} app
                      {project.applications === 1 ? "" : "s"}
                      {project.created_at ? ` · ${formatRelativeTime(project.created_at)}` : ""}
                    </p>
                  </div>
                  <ConfirmAction
                    endpoint={`admin/projects/${encodeURIComponent(project.uuid)}`}
                    title={`Delete ${project.name} and all its resources?`}
                    description="Space stops and removes every app, database, service, container, image, volume, network, and backup in this project. The project is removed from the server, not just from this list. This cannot be undone."
                    successTitle={`${project.name} deletion queued`}
                    confirmLabel="Delete everything"
                    pendingLabel="Queuing deletion"
                    variant="outline"
                    body={{ delete_backups: true }}
                    onSuccess={() =>
                      setDeletedProjects((current) =>
                        current.includes(project.uuid) ? current : [...current, project.uuid],
                      )
                    }
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </ConfirmAction>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Applications</h2>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                  The newest apps on the platform and their owners.
                </p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/applications">
                  View all
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
            </div>
            {overview.applications.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No applications yet.</p>
            ) : (
              <div className="mt-2 divide-y divide-border/60">
                {overview.applications.slice(0, 12).map((app) => (
                  <div key={app.uuid} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/applications/${app.uuid}`}
                        className="truncate text-[13px] font-medium hover:underline"
                      >
                        {app.name}
                      </Link>
                      <p className="truncate text-[11.5px] text-muted-foreground">
                        {app.owner || "no owner"} · {app.project || "no project"}
                      </p>
                    </div>
                    <div className="hidden shrink-0 items-center gap-3 sm:flex">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {app.created_at ? formatRelativeTime(app.created_at) : ""}
                      </span>
                      <ResourceStatusBadge status={app.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Recent deployments</h2>
                <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                  Latest builds and their results.
                </p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href="/deployments">
                  View all
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
            </div>
            {overview.deployments.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No deployments yet.</p>
            ) : (
              <div className="mt-2 divide-y divide-border/60">
                {overview.deployments.slice(0, 10).map((dep, i) => (
                  <div key={dep.uuid || i} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">
                        {dep.application_name || "Application"}
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {dep.commit ? String(dep.commit).slice(0, 7) : "deploy"} ·{" "}
                        {dep.created_at ? formatRelativeTime(dep.created_at) : ""}
                      </p>
                    </div>
                    <DeployStatusBadge status={dep.status || "queued"} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
