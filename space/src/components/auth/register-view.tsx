"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { SpaceLogo } from "@/components/logo";
import { Starfield } from "@/components/marketing/starfield";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const included = [
  "Free plan: 2 apps and 2 projects",
  "Deploy from any public Git repository",
  "Build logs, runtime logs, and instant rollback",
  "Upgrade to Pro or Enterprise any time",
];

export function RegisterView() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-background" />
        <div className="absolute -right-[15%] -top-[20%] h-[60vh] w-[60vw] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.14),transparent_65%)] blur-3xl" />
        <Starfield density={0.9} />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-5 sm:px-6">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Back to Space home">
            <SpaceLogo />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">
                <ArrowLeft className="size-3.5" />
                Sign in
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="grid w-full items-center gap-10 lg:grid-cols-[1fr_0.95fr]">
            <div className="hidden lg:block">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-foreground" />
                Free plan included
              </span>
              <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.035em]">
                Start deploying in{" "}
                <span className="text-gradient-brand">seconds.</span>
              </h1>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted-foreground">
                Your account is ready the moment you sign up. No setup steps,
                no servers to add, and no config files to write.
              </p>
              <ul className="mt-8 space-y-3">
                {included.map((line) => (
                  <li key={line} className="flex items-start gap-2.5 text-[13.5px]">
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-cosmic text-white">
                      <Check className="size-2.5" />
                    </span>
                    <span className="text-foreground/85">{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="w-full rounded-2xl border border-border bg-card-solid/80 p-6 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:p-8">
              <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Sign up and deploy your first app right away.
              </p>

              <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    disabled={loading}
                  />
                </div>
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
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmation">Confirm password</Label>
                  <Input
                    id="confirmation"
                    type="password"
                    autoComplete="new-password"
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    disabled={loading}
                  />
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

              <p className="mt-6 text-center text-[13px] text-muted-foreground">
                Already have an account?{" "}
                <Link href="/login" className="font-medium text-foreground hover:underline">
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
