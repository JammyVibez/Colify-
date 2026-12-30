"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Bot,
  Check,
  Github,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Server,
  ShieldCheck,
  Sun,
  Unplug,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProfilePayload } from "@/lib/types";
import { openGithubOAuth } from "@/lib/github-oauth";
import { cn } from "@/lib/utils";

type Props = {
  teamName: string;
  session: {
    authenticated: boolean;
    hasToken: boolean;
  };
  initialProfile: ProfilePayload | null;
};

const planLabel: Record<string, string> = {
  free: "Free",
  pro: "Pro",
  enterprise: "Enterprise",
};

async function readJson(res: Response) {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function apiError(body: Record<string, unknown>, fallback: string) {
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  if (typeof body.error === "string" && body.error.trim()) return body.error;
  const errors = body.errors as Record<string, unknown> | undefined;
  if (errors && typeof errors === "object") {
    const first = Object.values(errors)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return fallback;
}

export function SettingsView({ teamName, session, initialProfile }: Props) {
  const router = useRouter();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const [profile, setProfile] = React.useState<ProfilePayload | null>(initialProfile);

  const [name, setName] = React.useState(initialProfile?.user.name ?? "");
  const [email, setEmail] = React.useState(initialProfile?.user.email ?? "");
  const [bio, setBio] = React.useState(initialProfile?.user.bio ?? "");
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);

  const [githubToken, setGithubToken] = React.useState("");
  const [githubBusy, setGithubBusy] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/session", { method: "DELETE" });
      toast.success("Signed out");
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const res = await fetch("/api/coolify/space/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), bio: bio.trim() || null }),
      });
      const body = await readJson(res);
      if (!res.ok) throw new Error(apiError(body, "Could not save your profile."));
      const next = body as unknown as ProfilePayload;
      if (next.user) {
        setProfile(next);
        setName(next.user.name);
        setEmail(next.user.email);
        setBio(next.user.bio ?? "");
      }
      toast.success("Profile saved");
      router.refresh();
    } catch (error) {
      toast.error("Profile not saved", { description: error instanceof Error ? error.message : "Try again." });
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingPassword) return;
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/coolify/space/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        }),
      });
      const body = await readJson(res);
      if (!res.ok) throw new Error(apiError(body, "Could not change your password."));
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated");
    } catch (error) {
      toast.error("Password not changed", { description: error instanceof Error ? error.message : "Try again." });
    } finally {
      setSavingPassword(false);
    }
  };

  const connectGithubOauth = async () => {
    if (githubBusy) return;
    setGithubBusy(true);
    try {
      const result = await openGithubOAuth("/settings");
      if (result.status !== "connected") {
        throw new Error(result.reason || "GitHub did not finish the connection.");
      }
      const res = await fetch("/api/coolify/space/github", { cache: "no-store" });
      const body = await readJson(res);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              github: {
                ...prev.github,
                connected: Boolean(body.connected),
                username: (body.username as string | null) ?? null,
              },
            }
          : prev,
      );
      toast.success("GitHub connected");
      router.refresh();
    } catch (error) {
      toast.error("GitHub not connected", { description: error instanceof Error ? error.message : "Try again." });
    } finally {
      setGithubBusy(false);
    }
  };

  const connectGithub = async (event: React.FormEvent) => {
    event.preventDefault();
    if (githubBusy || githubToken.trim().length < 20) return;
    setGithubBusy(true);
    try {
      const res = await fetch("/api/coolify/space/github/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: githubToken.trim() }),
      });
      const body = await readJson(res);
      if (!res.ok) throw new Error(apiError(body, "Could not connect GitHub."));
      setGithubToken("");
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              github: {
                ...prev.github,
                connected: true,
                username: (body.username as string | null) ?? null,
              },
            }
          : prev,
      );
      toast.success("GitHub connected");
      router.refresh();
    } catch (error) {
      toast.error("GitHub not connected", { description: error instanceof Error ? error.message : "Try again." });
    } finally {
      setGithubBusy(false);
    }
  };

  const disconnectGithub = async () => {
    setGithubBusy(true);
    try {
      const res = await fetch("/api/coolify/space/github", { method: "DELETE" });
      if (!res.ok) {
        const body = await readJson(res);
        throw new Error(apiError(body, "Could not disconnect GitHub."));
      }
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              github: { ...prev.github, connected: false, username: null },
            }
          : prev,
      );
      toast.success("GitHub disconnected");
      router.refresh();
    } catch (error) {
      toast.error("GitHub not disconnected", { description: error instanceof Error ? error.message : "Try again." });
    } finally {
      setGithubBusy(false);
    }
  };

  const themes = [
    { id: "dark", label: "Dark", icon: Moon, hint: "Deep space" },
    { id: "light", label: "Light", icon: Sun, hint: "Calm daylight" },
    { id: "system", label: "System", icon: Monitor, hint: "Match your device" },
  ];

  const plan = profile?.plan ?? "free";
  const aiEnabled = plan === "pro" || plan === "enterprise";

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-4">
        {/* Profile */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                <UserRound className="size-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Profile</h2>
                <p className="text-[12px] text-muted-foreground">Your name, email, and bio</p>
              </div>
              <Badge variant="outline" className="ml-auto uppercase">
                {planLabel[plan] ?? plan}
              </Badge>
            </div>

            <form onSubmit={saveProfile} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input
                    id="profile-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoComplete="name"
                    disabled={!profile}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="profile-email">Email</Label>
                  <Input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    disabled={!profile}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-bio">Bio</Label>
                <Textarea
                  id="profile-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder="Tell your team what you build."
                  disabled={!profile}
                />
                <p className="text-right font-mono text-[10.5px] text-muted-foreground">{bio.length}/500</p>
              </div>
              <Button type="submit" disabled={savingProfile || !profile}>
                {savingProfile && <Loader2 className="size-4 animate-spin" />}
                Save profile
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Security */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                <Lock className="size-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Security</h2>
                <p className="text-[12px] text-muted-foreground">Change your Space account password</p>
              </div>
            </div>
            <form onSubmit={savePassword} className="mt-5 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="current-password">Current password</Label>
                <Input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-password">New password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="confirm-password">Confirm new password</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
              </div>
              <Button type="submit" variant="secondary" disabled={savingPassword}>
                {savingPassword && <Loader2 className="size-4 animate-spin" />}
                Update password
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Providers */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                <Github className="size-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Providers</h2>
                <p className="text-[12px] text-muted-foreground">GitHub and AI provider settings</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div className="min-w-0 rounded-xl border border-border bg-surface-1 p-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Github className="size-4 shrink-0" />
                  <p className="text-[13px] font-medium">GitHub</p>
                  {profile?.github.connected ? (
                    <Badge variant="success" className="max-w-full truncate">
                      Connected{profile.github.username ? ` as ${profile.github.username}` : ""}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Not connected</Badge>
                  )}
                  {profile?.github.connected && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="ml-auto shrink-0"
                      onClick={() => void disconnectGithub()}
                      disabled={githubBusy}
                    >
                      {githubBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Unplug className="size-3.5" />}
                      Disconnect
                    </Button>
                  )}
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                  Connect GitHub to list public and private repositories and deploy them in one click. Space adds a
                  read-only deploy key for private repositories. The token is stored encrypted.
                </p>
                {!profile?.github.connected && (
                  <div className="mt-3 space-y-3">
                    {profile?.github.oauth_available ? (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Button type="button" onClick={() => void connectGithubOauth()} disabled={githubBusy}>
                          {githubBusy ? <Loader2 className="size-4 animate-spin" /> : <Github className="size-4" />}
                          Connect GitHub
                        </Button>
                        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                          Authorize Space once. No token to copy or rotate.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-[11.5px] leading-relaxed text-muted-foreground">
                        One-click GitHub OAuth is not configured. Add{" "}
                        <code className="break-all font-mono text-[11px]">SPACE_GITHUB_CLIENT_ID</code> and{" "}
                        <code className="break-all font-mono text-[11px]">SPACE_GITHUB_CLIENT_SECRET</code> on the
                        backend.
                      </div>
                    )}
                    <details className="rounded-lg border border-border bg-card px-3 py-2">
                      <summary className="cursor-pointer list-none text-[11.5px] font-medium text-muted-foreground">
                        Use a personal access token instead
                      </summary>
                      <form onSubmit={connectGithub} className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <Input
                          type="password"
                          value={githubToken}
                          onChange={(e) => setGithubToken(e.target.value)}
                          placeholder="ghp_... or github_pat_..."
                          autoComplete="off"
                          spellCheck={false}
                          className="min-w-0 font-mono text-[13px]"
                          disabled={githubBusy}
                        />
                        <Button type="submit" disabled={githubBusy || githubToken.trim().length < 20}>
                          {githubBusy && <Loader2 className="size-4 animate-spin" />}
                          Connect
                        </Button>
                      </form>
                    </details>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-border bg-surface-1 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Bot className="size-4" />
                  <p className="text-[13px] font-medium">AI provider</p>
                  <Badge variant="outline">Space AI</Badge>
                  <Badge variant={aiEnabled ? "success" : "outline"} className="ml-auto">
                    {aiEnabled ? "Available" : "Pro only"}
                  </Badge>
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
                  Space AI runs inside your workspace. It uses your GitHub provider connection and your workspace
                  permissions. It can deploy repositories, redeploy apps, and show status.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {aiEnabled ? (
                    <Button asChild size="sm">
                      <Link href="/assistant">Open AI assistant</Link>
                    </Button>
                  ) : (
                    <Button asChild size="sm" variant="secondary">
                      <Link href="/billing">View Pro plan</Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Appearance */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground/80">
                <Palette className="size-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Appearance</h2>
                <p className="text-[12px] text-muted-foreground">Choose how Space looks on this device</p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {themes.map((option) => {
                const active = mounted && theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setTheme(option.id)}
                    className={cn(
                      "relative flex flex-col items-start gap-3 rounded-xl border p-4 text-left transition-all",
                      active
                        ? "border-primary/50 bg-primary/[0.08]"
                        : "border-border bg-surface-1 hover:border-foreground/20 hover:bg-surface-2",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-lg border",
                        active
                          ? "border-primary/40 bg-primary/15 text-foreground"
                          : "border-border bg-surface-2 text-muted-foreground",
                      )}
                    >
                      <option.icon className="size-4" />
                    </span>
                    <span>
                      <span className="block text-[13px] font-medium">{option.label}</span>
                      <span className="block text-[11px] text-muted-foreground">{option.hint}</span>
                    </span>
                    {active && (
                      <span className="absolute right-3 top-3 flex size-4 items-center justify-center rounded-full bg-cosmic text-white">
                        <Check className="size-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {mounted && (
              <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                <Laptop className="size-3.5" />
                Current look: {resolvedTheme === "dark" ? "Dark" : "Light"}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        {/* Connection */}
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                <Server className="size-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Workspace</h2>
                <p className="text-[12px] text-muted-foreground">Your Space Cloud workspace</p>
              </div>
              <Badge variant="success" className="ml-auto">
                Live
              </Badge>
            </div>
            <div className="mt-4 space-y-2.5 rounded-xl border border-border bg-surface-1 p-3.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Workspace</span>
                <span className="truncate font-medium">{teamName}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Plan</span>
                <span>{planLabel[plan] ?? plan}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Level</span>
                <span>{profile ? `Level ${profile.level} · ${profile.xp} XP` : "—"}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Streak</span>
                <span>{profile ? `${profile.streak} days` : "—"}</span>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-foreground bg-foreground/[0.06] p-3.5 text-[12.5px] text-foreground dark:text-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              <p>
                Space signs in through your account and keeps the token in an http-only cookie. No password is stored
                in the browser.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Session */}
        <Card>
          <CardContent className="p-5">
            <h2 className="text-[15px] font-semibold tracking-tight">Session</h2>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              Signed in to <span className="text-foreground/85">{teamName}</span>
            </p>
            <div className="mt-4 space-y-2.5 rounded-xl border border-border bg-surface-1 p-3.5 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Mode</span>
                <span>Live</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Token stored</span>
                <span>{session.hasToken ? "Yes" : "No"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Cookie security</span>
                <span>http-only · same-site</span>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="mt-4 w-full"
              onClick={() => void signOut()}
              disabled={signingOut}
            >
              <LogOut className="size-4" />
              Sign out
            </Button>
          </CardContent>
        </Card>

        {/* About */}
        <Card>
          <CardContent className="p-5">
            <h2 className="text-[15px] font-semibold tracking-tight">About Space</h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
              Space is a cloud hosting platform. Create an account, connect a Git repository, and deploy. Space builds
              and runs your apps, manages databases, and keeps your logs and deployments in one place.
            </p>
            <dl className="mt-4 space-y-2 border-t border-border/70 pt-3.5 text-[12.5px]">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Frontend</dt>
                <dd className="font-mono text-[11.5px]">Next.js 15 · React 19</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Engine</dt>
                <dd className="font-mono text-[11.5px]">Space Cloud API</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Key rotation</dt>
                <dd className="inline-flex items-center gap-1 font-mono text-[11.5px]">
                  <KeyRound className="size-3" />
                  Managed
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
