"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, Rocket, ShieldCheck, Timer } from "lucide-react";
import { AuthFrame } from "@/components/auth/auth-frame";
import { SocialButtons } from "@/components/auth/social-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SocialProviderOption } from "@/lib/coolify";

type Props = {
  backendOnline: boolean;
  social?: Record<string, SocialProviderOption>;
  initialError?: string | null;
};

const bullets = [
  { icon: Rocket, title: "Ship in seconds", text: "Push to Git and go live." },
  { icon: ShieldCheck, title: "Secure by default", text: "HTTPS and safe sessions." },
  { icon: Timer, title: "Live logs", text: "Watch builds as they run." },
];

export function LoginView({ backendOnline, social, initialError }: Props) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initialError ?? null);

  const finish = () => {
    router.push("/dashboard");
    router.refresh();
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "password", email: email.trim(), password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || data.message || "Could not sign in.");
      }
      finish();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  };

  return (
    <AuthFrame
      eyebrow="Space launch control"
      headline={
        <>
          Welcome back to <span className="text-gradient-brand">mission control.</span>
        </>
      }
      description="Sign in to deploy apps, manage databases, and watch every server from one fast place. Your workspace is exactly where you left it."
      bullets={bullets}
      footerNote="Space Cloud · Deploy apps in seconds. Your session stays on Space servers."
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Sign in</p>
          <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em]">Welcome back</h2>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Pick up where you left off.</p>
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface-1 text-foreground">
          <Rocket className="size-4" />
        </span>
      </div>

      {!backendOnline && (
        <p className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-[12.5px] text-amber-200">
          Space is offline right now. Try again in a moment.
        </p>
      )}

      <div className="mt-5">
        <SocialButtons providers={social} from="login" onUnavailable={setError} disabled={loading} />
      </div>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">or continue with email</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            disabled={loading}
            className="h-10"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-[11.5px] text-muted-foreground transition-colors hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              disabled={loading}
              className="h-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-foreground"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-5 text-center text-[12.5px] text-muted-foreground">
        New to Space?{" "}
        <Link href="/register" className="font-medium text-foreground hover:underline">
          Create an account
        </Link>
      </p>

      <p className="mt-4 text-center text-[10.5px] leading-relaxed text-muted-foreground">
        Protected by an http-only session cookie. Space never stores your password in the browser.
      </p>
    </AuthFrame>
  );
}
