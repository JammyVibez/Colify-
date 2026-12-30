"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Rocket, ShieldCheck, Timer } from "lucide-react";
import { SpaceLogo, SpaceMark } from "@/components/logo";
import { Starfield } from "@/components/marketing/starfield";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  backendOnline: boolean;
};

const perks = [
  { icon: Rocket, title: "Deploys in seconds", text: "Push to Git and your app goes live." },
  { icon: ShieldCheck, title: "Secure by default", text: "HTTPS, isolated containers, and safe sessions." },
  { icon: Timer, title: "Live status and logs", text: "Build and runtime logs update while you watch." },
];

export function LoginView({ backendOnline }: Props) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-background" />
        <div className="absolute -left-[20%] -top-[25%] h-[70vh] w-[80vw] animate-aurora rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.16),transparent_65%)] blur-3xl" />
        <div className="absolute -bottom-[25%] right-[-15%] h-[65vh] w-[65vw] animate-float-slow rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.1),transparent_65%)] blur-3xl" />
        <div className="cosmic-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,#000_20%,transparent_80%)]" />
        <Starfield density={1.15} />
        <div className="noise absolute inset-0 opacity-[0.04]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-6">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Back to Space home">
            <SpaceLogo />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link href="/">
                <ArrowLeft className="size-3.5" />
                Back
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="grid w-full items-center gap-12 lg:grid-cols-[1fr_0.95fr]">
            {/* Story panel */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="hidden lg:block"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
                <span className="size-1.5 rounded-full bg-foreground shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                Space launch control
              </span>
              <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.035em] xl:text-5xl">
                Welcome back to{" "}
                <span className="text-gradient-brand">mission control.</span>
              </h1>
              <p className="mt-5 max-w-md text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
                Sign in to deploy apps, manage databases, and watch your servers
                from one fast place.
              </p>

              <div className="mt-9 space-y-4">
                {perks.map((perk) => (
                  <div key={perk.title} className="flex items-start gap-3.5">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                      <perk.icon className="size-4" />
                    </span>
                    <div>
                      <p className="text-[14px] font-medium tracking-tight">{perk.title}</p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">{perk.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-10 flex items-center gap-4 rounded-2xl border border-border bg-surface-1 p-4 backdrop-blur">
                <div className="flex size-11 items-center justify-center rounded-xl bg-cosmic shadow-[0_10px_24px_-8px_rgba(161,161,170,0.5)]">
                  <SpaceMark className="size-7 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
                    Space Cloud
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    Real deploys on real servers. Free plan included.
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Auth card */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="relative mx-auto w-full max-w-md"
            >
              <div className="pointer-events-none absolute -inset-6 rounded-[32px] bg-[radial-gradient(circle_at_top,rgba(161,161,170,0.16),transparent_60%)] blur-2xl" />
              <div className="glass-strong relative overflow-hidden rounded-[24px] p-6 shadow-[0_50px_120px_-40px_rgba(0,0,0,0.85)] sm:p-8">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />

                <h2 className="text-xl font-semibold tracking-tight">Sign in</h2>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  Enter your Space account details to continue.
                </p>

                {!backendOnline && (
                  <p className="mt-4 rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-2.5 text-[12.5px] text-foreground dark:text-foreground">
                    Space is offline right now. Try again in a moment.
                  </p>
                )}

                <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">Password</Label>
                      <Link
                        href="/forgot-password"
                        className="text-[12px] text-muted-foreground hover:text-foreground hover:underline"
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
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-2.5 text-[13px] text-foreground dark:text-foreground"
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

                <p className="mt-6 text-center text-[13px] text-muted-foreground">
                  New to Space?{" "}
                  <Link href="/register" className="font-medium text-foreground hover:underline">
                    Create an account
                  </Link>
                </p>
              </div>
            </motion.div>
          </div>
        </div>

        <p className="text-center text-[11.5px] text-muted-foreground">
          Space Cloud · Deploy apps in seconds. Your session stays on Space servers.
        </p>
      </div>
    </div>
  );
}
