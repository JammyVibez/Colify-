"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { SpaceLogo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ResetView({ token, initialEmail }: { token: string; initialEmail: string }) {
  const [email, setEmail] = React.useState(initialEmail);
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and a new password.");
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
          mode: "reset",
          token,
          email: email.trim(),
          password,
          password_confirmation: confirmation,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || data.message || "Could not reset the password.");
      }
      setDone(data.message || "Your password was reset. You can sign in now.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-4 py-5 sm:px-6">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="Back to Space home">
            <SpaceLogo />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">
              <ArrowLeft className="size-3.5" />
              Sign in
            </Link>
          </Button>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-semibold tracking-tight">Choose a new password</h1>

            {!token ? (
              <div className="mt-5 space-y-4">
                <p className="rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-3 text-[13px] text-foreground dark:text-foreground">
                  This reset link is missing its token. Request a new link from the forgot
                  password page.
                </p>
                <Button asChild className="w-full">
                  <Link href="/forgot-password">Request a new link</Link>
                </Button>
              </div>
            ) : done ? (
              <div className="mt-5 space-y-4">
                <p className="flex items-start gap-2.5 rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-3 text-[13px] text-foreground dark:text-foreground">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                  {done}
                </p>
                <Button asChild size="lg" className="w-full">
                  <Link href="/login">
                    Sign in
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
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
                  <Label htmlFor="password">New password</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmation">Confirm new password</Label>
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
                      Saving password...
                    </>
                  ) : (
                    <>
                      Reset password
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
