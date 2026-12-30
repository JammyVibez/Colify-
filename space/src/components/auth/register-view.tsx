"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Eye, EyeOff, Loader2, Rocket, ShieldCheck, Timer } from "lucide-react";
import { AuthFrame } from "@/components/auth/auth-frame";
import { SocialButtons } from "@/components/auth/social-buttons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SocialProviderOption } from "@/lib/coolify";
import { cn } from "@/lib/utils";

type Props = {
  social?: Record<string, SocialProviderOption>;
  initialError?: string | null;
};

const bullets = [
  { icon: Rocket, title: "Free to start", text: "2 apps and 2 projects." },
  { icon: ShieldCheck, title: "No setup", text: "No servers or config files." },
  { icon: Timer, title: "Live in seconds", text: "Push and deploy right away." },
];

function strengthOf(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;
  return Math.min(score, 4);
}

export function RegisterView({ social, initialError }: Props) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initialError ?? null);
  const strength = strengthOf(password);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter your name.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and a password.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "register",
          name: name.trim(),
          email: email.trim(),
          password,
          password_confirmation: confirmation,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || data.message || "Could not create the account.");
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  };

  return (
    <AuthFrame
      eyebrow="Free plan included"
      headline={
        <>
          Your first deploy is <span className="text-gradient-brand">seconds away.</span>
        </>
      }
      description="Create an account and ship your first app without adding a server, writing a config file, or touching a terminal. Everything is ready when you sign up."
      bullets={bullets}
      footerNote="Space Cloud · Free plan included. Upgrade whenever you need more."
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Create account</p>
          <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em]">Start building</h2>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Free plan, no card required.</p>
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface-1 text-foreground">
          <Rocket className="size-4" />
        </span>
      </div>

      <div className="mt-5">
        <SocialButtons providers={social} from="register" onUnavailable={setError} disabled={loading} />
      </div>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">or use email</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={submit} className="space-y-3.5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            disabled={loading}
            className="h-10"
          />
        </div>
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
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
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
          {password && (
            <div className="flex items-center gap-1.5 pt-0.5">
              {[0, 1, 2, 3].map((index) => (
                <span
                  key={index}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    index < strength
                      ? strength <= 1
                        ? "bg-red-400"
                        : strength === 2
                          ? "bg-amber-400"
                          : "bg-emerald-400"
                      : "bg-border",
                  )}
                />
              ))}
              <span className="ml-1 w-14 text-right text-[10px] text-muted-foreground">
                {strength <= 1 ? "Weak" : strength === 2 ? "Fair" : strength === 3 ? "Good" : "Strong"}
              </span>
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirmation">Confirm password</Label>
          <Input
            id="confirmation"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            placeholder="Repeat your password"
            disabled={loading}
            className="h-10"
          />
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
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-4 flex items-start gap-2 text-[10.5px] leading-relaxed text-muted-foreground">
        <Check className="mt-0.5 size-3 shrink-0 text-emerald-400" />
        By creating an account you agree to the Space terms and privacy policy.
      </p>

      <p className="mt-5 text-center text-[12.5px] text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-foreground hover:underline">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
