"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  CalendarDays,
  Check,
  ExternalLink,
  Flame,
  Github,
  Loader2,
  Mail,
  Pencil,
  Rocket,
  Save,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { ProfilePayload } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "S"
  );
}

function readError(body: Record<string, unknown>, fallback: string) {
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  const errors = body.errors as Record<string, unknown> | undefined;
  if (errors && typeof errors === "object") {
    const first = Object.values(errors)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return fallback;
}

export function ProfileView({ profile }: { profile: ProfilePayload }) {
  const router = useRouter();
  const user = profile?.user;
  const stats = profile?.stats ?? {
    applications: 0,
    projects: 0,
    deployments: 0,
    successful: 0,
    failed: 0,
    running: 0,
  };
  const activity = Array.isArray(profile?.activity) ? profile.activity : [];
  const recent = Array.isArray(profile?.recent_deployments) ? profile.recent_deployments : [];

  const [saved, setSaved] = React.useState<{ name: string; email: string; bio: string } | null>(null);
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [name, setName] = React.useState(user?.name ?? "");
  const [email, setEmail] = React.useState(user?.email ?? "");
  const [bio, setBio] = React.useState(user?.bio ?? "");

  const displayName = saved?.name || user?.name?.trim() || user?.email?.split("@")[0] || "Space user";
  const displayEmail = saved?.email || user?.email || "";
  const displayBio = saved?.bio ?? user?.bio ?? "";
  const maxActivity = Math.max(1, ...activity.map((day) => day.count));
  const totalActivity = activity.reduce((sum, day) => sum + day.count, 0);
  const levelProgress = Math.min(100, Math.max(0, Number(profile?.level_progress) || 0));
  const plan = profile?.plan ?? "free";

  const startEditing = () => {
    setName(displayName);
    setEmail(displayEmail);
    setBio(displayBio);
    setEditing(true);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/coolify/space/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          bio: bio.trim() || null,
        }),
      });
      const text = await res.text();
      let body: Record<string, unknown> = {};
      try {
        body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        body = {};
      }
      if (!res.ok) throw new Error(readError(body, "Could not save your profile."));
      setSaved({ name: name.trim(), email: email.trim(), bio: bio.trim() });
      setEditing(false);
      toast.success("Profile updated", { description: "Your account details are saved." });
      router.refresh();
    } catch (error) {
      toast.error("Profile not saved", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="relative">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(161,161,170,0.22),transparent_55%)]" />
          <div className="cosmic-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,#000,transparent_85%)]" />
          <CardContent className="relative p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-cosmic text-lg font-bold text-white shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] sm:size-20 sm:text-xl">
                {initials(displayName)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="min-w-0 break-words text-xl font-semibold tracking-tight sm:text-2xl">
                    {displayName}
                  </h2>
                  <Badge variant="outline" className="uppercase">
                    {planLabel[plan] ?? plan}
                  </Badge>
                  {user?.is_admin && (
                    <Badge variant="outline" className="gap-1">
                      <ShieldCheck className="size-3" />
                      Admin
                    </Badge>
                  )}
                </div>
                <p className="mt-1 break-all text-[12.5px] text-muted-foreground">{displayEmail}</p>
                <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-[13px] leading-relaxed text-muted-foreground">
                  {displayBio || "No bio yet. Add a short note about what you build."}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted-foreground">
                  {profile?.team?.name && (
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Users className="size-3.5 shrink-0" />
                      <span className="truncate">{profile.team.name}</span>
                    </span>
                  )}
                  {user?.created_at && (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-3.5" />
                      Joined{" "}
                      {new Date(user.created_at).toLocaleDateString(undefined, {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="size-3.5" />
                    {stats.running} running
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 sm:justify-end">
                <Button type="button" variant="secondary" size="sm" onClick={startEditing}>
                  <Pencil className="size-3.5" />
                  Edit profile
                </Button>
                <Button asChild size="sm">
                  <Link href="/settings">
                    Settings
                    <ExternalLink className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </div>

            {editing && (
              <form
                onSubmit={saveProfile}
                className="mt-5 rounded-2xl border border-border bg-surface-1 p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[14px] font-semibold tracking-tight">Edit profile</h3>
                    <p className="text-[11.5px] text-muted-foreground">Name, email, and a short bio.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    aria-label="Close profile editor"
                    className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="profile-name">Name</Label>
                    <Input
                      id="profile-name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                      maxLength={255}
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="profile-email">Email</Label>
                    <Input
                      id="profile-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      maxLength={255}
                    />
                  </div>
                  <div className="min-w-0 space-y-1.5 sm:col-span-2">
                    <Label htmlFor="profile-bio">Bio</Label>
                    <Textarea
                      id="profile-bio"
                      value={bio}
                      onChange={(event) => setBio(event.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder="Building fast products with Space."
                    />
                    <p className="text-right font-mono text-[10.5px] text-muted-foreground">
                      {bio.length}/500
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                    Save profile
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            <Trophy className="size-3.5" />
            Level {profile?.level ?? 1}
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{profile?.xp ?? 0} XP</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${levelProgress}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {profile?.xp_in_level ?? 0} / {profile?.xp_for_next_level ?? 250} XP to level{" "}
            {(profile?.level ?? 1) + 1}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            <Flame className="size-3.5" />
            Daily streak
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">
            {profile?.streak ?? 0}{" "}
            <span className="text-sm font-medium text-muted-foreground">
              {(profile?.streak ?? 0) === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {profile?.last_active_date ? `Last active ${profile.last_active_date}` : "Active today"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            <Rocket className="size-3.5" />
            Applications
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{stats.applications}</p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {stats.running} running · {stats.projects} projects
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-wider text-muted-foreground">
            <Activity className="size-3.5" />
            Deployments
          </div>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{stats.deployments}</p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {stats.successful} successful · {stats.failed} failed
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="size-4 text-muted-foreground" />
                <h3 className="text-[15px] font-semibold tracking-tight">Deploy activity</h3>
              </div>
              <Badge variant="outline" className="font-mono text-[10px] uppercase tracking-wider">
                {totalActivity} in 30 days
              </Badge>
            </div>
            <div
              className="mt-5 flex h-24 items-end gap-1 sm:gap-1.5"
              role="img"
              aria-label="Deploy activity for the last 30 days"
            >
              {activity.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center rounded-xl border border-dashed border-border text-[12px] text-muted-foreground">
                  Activity appears after your first deployment.
                </div>
              ) : (
                activity.map((day) => {
                  const height =
                    day.count === 0 ? 5 : Math.max(12, Math.round((day.count / maxActivity) * 88));
                  return (
                    <div
                      key={day.date}
                      className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                    >
                      <div
                        title={`${day.date}: ${day.count} deployment${day.count === 1 ? "" : "s"}`}
                        className="w-full rounded-sm bg-foreground/70 transition-colors group-hover:bg-foreground"
                        style={{ height }}
                      />
                    </div>
                  );
                })
              )}
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>{activity[0]?.date?.slice(5) ?? "—"}</span>
              <span>Today</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { label: "Deployments", value: stats.deployments },
                { label: "Successful", value: stats.successful },
                { label: "Failed", value: stats.failed },
                { label: "Running", value: stats.running },
              ].map((item) => (
                <div key={item.label} className="min-w-0 rounded-xl border border-border bg-surface-1 p-3">
                  <p className="truncate font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">{item.value}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardContent className="p-5">
              <h3 className="text-[15px] font-semibold tracking-tight">Account</h3>
              <dl className="mt-3 space-y-3 text-[12.5px]">
                <div className="flex items-start justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted-foreground">
                    <Mail className="size-3.5" />
                    Email
                  </dt>
                  <dd className="min-w-0 break-all text-right font-mono text-[11px]">
                    {displayEmail || "—"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted-foreground">
                    <Users className="size-3.5" />
                    Team
                  </dt>
                  <dd className="min-w-0 truncate text-right font-medium">{profile?.team?.name || "—"}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted-foreground">
                    <Sparkles className="size-3.5" />
                    Plan
                  </dt>
                  <dd className="min-w-0 text-right">
                    <Link href="/billing" className="font-medium hover:underline">
                      {planLabel[plan] ?? plan}
                    </Link>
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="inline-flex shrink-0 items-center gap-2 text-muted-foreground">
                    <Github className="size-3.5" />
                    GitHub
                  </dt>
                  <dd className="min-w-0 text-right">
                    {profile?.github?.connected ? (
                      <span className="inline-flex max-w-full items-center gap-1.5 font-mono text-[11px]">
                        <Check className="size-3 shrink-0 text-emerald-500" />
                        <span className="truncate">
                          {profile.github.username ? `@${profile.github.username}` : "Connected"}
                        </span>
                      </span>
                    ) : (
                      <Link href="/settings" className="font-medium hover:underline">
                        Connect
                      </Link>
                    )}
                  </dd>
                </div>
              </dl>
              <Button asChild variant="secondary" size="sm" className="mt-4 w-full">
                <Link href="/settings">Manage account</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold tracking-tight">Recent deployments</h3>
                <Link
                  href="/deployments"
                  className="text-[11.5px] text-muted-foreground hover:text-foreground"
                >
                  View all
                </Link>
              </div>
              {recent.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-8 text-center text-[12.5px] text-muted-foreground">
                  No deployments yet. Deploy your first app to earn XP.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-border/60">
                  {recent.map((dep) => (
                    <li key={dep.uuid} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[12.5px] font-medium">
                          {dep.application_name || "Application"}
                        </p>
                        <p className="mt-0.5 line-clamp-1 break-words text-[11px] text-muted-foreground">
                          {dep.commit_message || dep.commit?.slice(0, 7) || dep.uuid}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-[10.5px] capitalize text-muted-foreground">
                          {String(dep.status).replace(/_/g, " ")}
                        </p>
                        {dep.created_at && (
                          <TimeAgo
                            value={dep.created_at}
                            className="text-[10px] text-muted-foreground"
                          />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
