"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Ban,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  TriangleAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorNotice } from "@/components/app/error-notice";
import { DeployStatusBadge } from "@/components/app/status-badge";
import { formatRelativeTime } from "@/lib/utils";
import type { AdminOverview, PlanId } from "@/lib/types";

type Props = {
  overview: AdminOverview | null;
  error: string | null;
};

const planOptions: { id: PlanId; label: string }[] = [
  { id: "free", label: "Free" },
  { id: "pro", label: "Pro" },
  { id: "enterprise", label: "Enterprise" },
];

export function AdminView({ overview, error }: Props) {
  const router = useRouter();
  const [pendingId, setPendingId] = React.useState<number | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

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
      router.refresh();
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
    { label: "Accounts", value: totals.users, hint: `${totals.suspended} suspended`, icon: Users },
    { label: "Applications", value: totals.applications, hint: `${totals.projects} projects`, icon: Activity },
    {
      label: "Deployments",
      value: totals.deployments,
      hint: `${totals.failed_deployments} failed`,
      icon: totals.failed_deployments > 0 ? TriangleAlert : CheckCircle2,
    },
    { label: "Teams", value: totals.teams, hint: "workspaces", icon: ShieldAlert },
  ];

  return (
    <div className="space-y-5">
      {actionError && <ErrorNotice message={actionError} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {stat.label}
                </p>
                <stat.icon className="size-4 text-muted-foreground" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight">{stat.value}</p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">{stat.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-5">
          <h2 className="text-[15px] font-semibold tracking-tight">Accounts</h2>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            Set a plan or suspend an account that breaks the rules.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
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
                {overview.users.map((user) => (
                  <tr key={user.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium">
                        {user.name}
                        {user.is_admin && (
                          <Badge variant="outline" className="ml-2">
                            owner
                          </Badge>
                        )}
                      </p>
                      <p className="truncate text-[11.5px] text-muted-foreground">{user.email}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Plan for ${user.email}`}
                        value={user.plan}
                        disabled={user.is_admin || pendingId === user.id}
                        onChange={(e) =>
                          void updateUser(user.id, { plan: e.target.value as PlanId })
                        }
                        className="h-8 rounded-lg border border-input bg-surface-1 px-2 text-[12.5px] outline-none focus-visible:border-primary/60 disabled:opacity-50"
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
                      {user.is_admin ? (
                        <Badge variant="success">Active</Badge>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant={user.suspended ? "secondary" : "outline"}
                          disabled={pendingId === user.id}
                          onClick={() =>
                            void updateUser(user.id, { suspended: !user.suspended })
                          }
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardContent className="p-5">
            <h2 className="text-[15px] font-semibold tracking-tight">Applications</h2>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              The newest apps on the platform and their owners.
            </p>
            {overview.applications.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No applications yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-border/60">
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
                    <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                      {app.created_at ? formatRelativeTime(app.created_at) : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h2 className="text-[15px] font-semibold tracking-tight">Recent deployments</h2>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              Latest builds and their results.
            </p>
            {overview.deployments.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No deployments yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-border/60">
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
