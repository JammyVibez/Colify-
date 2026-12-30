"use client";

import * as React from "react";
import Link from "next/link";
import { Activity, Flame, Rocket, Sparkles, Trophy } from "lucide-react";
import type { ProfilePayload } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { TimeAgo } from "./time-ago";

const planLabel: Record<string, string> = {
  free: "Free",
  pro: "Pro",
  enterprise: "Enterprise",
};

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "S"
  );
}

export function ProfileView({ profile }: { profile: ProfilePayload }) {
  const { user, stats, activity, recent_deployments: recent } = profile;
  const maxActivity = Math.max(1, ...activity.map((day) => day.count));

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start gap-4">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-cosmic text-lg font-bold text-white">
              {initials(user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-xl font-semibold tracking-tight">{user.name}</h2>
                <Badge variant="outline" className="uppercase">
                  {planLabel[profile.plan] ?? profile.plan}
                </Badge>
                {user.is_admin && <Badge variant="outline">Admin</Badge>}
              </div>
              <p className="mt-0.5 break-all text-[12.5px] text-muted-foreground">{user.email}</p>
              <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
                {user.bio || "No bio yet. Add one in Settings."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/settings"
                className="inline-flex h-9 items-center rounded-xl border border-border bg-surface-1 px-3.5 text-[12.5px] font-medium transition-colors hover:bg-surface-2"
              >
                Edit settings
              </Link>
              <Link
                href="/assistant"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-[12.5px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Sparkles className="size-3.5" />
                AI assistant
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface-1 p-4">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Trophy className="size-3.5" />
                Level {profile.level}
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">{profile.xp} XP</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, Math.max(0, profile.level_progress))}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                {profile.xp_in_level} / {profile.xp_for_next_level} XP to level {profile.level + 1}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-1 p-4">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Flame className="size-3.5" />
                Daily streak
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">
                {profile.streak} {profile.streak === 1 ? "day" : "days"}
              </p>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                {profile.last_active_date ? `Last active ${profile.last_active_date}` : "Active today"}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-1 p-4">
              <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <Rocket className="size-3.5" />
                Applications
              </div>
              <p className="mt-1.5 text-2xl font-semibold tabular-nums">{stats.applications}</p>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground">
                {stats.running} running · {stats.projects} projects
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-muted-foreground" />
              <h3 className="text-[15px] font-semibold tracking-tight">Activity · last 30 days</h3>
            </div>
            <div className="mt-4 flex items-end gap-1 sm:gap-1.5" role="img" aria-label="Deploy activity for the last 30 days">
              {activity.map((day) => {
                const height = day.count === 0 ? 4 : Math.max(10, Math.round((day.count / maxActivity) * 84));
                return (
                  <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <div
                      title={`${day.date}: ${day.count} deployment${day.count === 1 ? "" : "s"}`}
                      className="w-full rounded-sm bg-foreground/80"
                      style={{ height }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>{activity[0]?.date?.slice(5)}</span>
              <span>Today</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { label: "Deployments", value: stats.deployments },
                { label: "Successful", value: stats.successful },
                { label: "Failed", value: stats.failed },
                { label: "Running", value: stats.running },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-border bg-surface-1 p-3">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">{item.value}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="text-[15px] font-semibold tracking-tight">Recent deployments</h3>
            {recent.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-8 text-center text-[12.5px] text-muted-foreground">
                No deployments yet. Deploy your first app to earn XP.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border/60">
                {recent.map((dep) => (
                  <li key={dep.uuid} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium">
                        {dep.application_name || "Application"}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {dep.commit_message || dep.commit?.slice(0, 7) || dep.uuid}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-[10.5px] capitalize text-muted-foreground">
                        {String(dep.status).replace(/_/g, " ")}
                      </p>
                      {dep.created_at && <TimeAgo value={dep.created_at} className="text-[10px] text-muted-foreground" />}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
