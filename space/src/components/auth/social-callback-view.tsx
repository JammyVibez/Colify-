"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, CircleAlert, Loader2, ShieldCheck } from "lucide-react";
import { SpaceLogo } from "@/components/logo";
import { Starfield } from "@/components/marketing/starfield";
import { Button } from "@/components/ui/button";

const providerNames: Record<string, string> = {
  google: "Google",
  github: "GitHub",
  bitbucket: "Bitbucket",
};

export function SocialCallbackView() {
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const provider = params.get("provider") ?? "provider";
  const [error, setError] = React.useState<string | null>(null);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!code) {
      setError("The sign-in code is missing. Start again from the sign-in page.");
      return;
    }

    void (async () => {
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "social", code }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string; message?: string; redirect?: string };
        if (!res.ok || !data.ok) {
          throw new Error(data.error || data.message || "Could not complete the sign-in.");
        }
        router.replace(data.redirect || "/dashboard");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not complete the sign-in.");
      }
    })();
  }, [code, router]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-background" />
        <div className="absolute left-1/2 top-1/2 h-[70vh] w-[70vw] -translate-x-1/2 -translate-y-1/2 animate-aurora rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.2),transparent_62%)] blur-3xl" />
        <div className="cosmic-grid absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_center,#000_20%,transparent_75%)]" />
        <Starfield density={1.1} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm"
      >
        <div className="mb-6 flex justify-center">
          <SpaceLogo />
        </div>
        <div className="glass-strong relative overflow-hidden rounded-[24px] p-7 text-center shadow-[0_50px_120px_-45px_rgba(0,0,0,0.9)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/55 to-transparent" />

          {error ? (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive">
                <CircleAlert className="size-5" />
              </span>
              <h1 className="mt-4 text-lg font-semibold tracking-tight">Sign-in did not finish</h1>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">{error}</p>
              <div className="mt-5 grid gap-2">
                <Button asChild size="lg">
                  <Link href="/login">
                    Back to sign in
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild variant="ghost">
                  <Link href="/register">Create an account</Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                <Loader2 className="size-5 animate-spin" />
              </span>
              <h1 className="mt-4 text-lg font-semibold tracking-tight">
                Finishing your {providerNames[provider] ?? "secure"} sign-in
              </h1>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
                Verifying the provider response and opening your workspace.
              </p>
              <div className="mt-5 flex items-center justify-center gap-1.5">
                {[0, 1, 2].map((index) => (
                  <motion.span
                    key={index}
                    className="size-1.5 rounded-full bg-primary"
                    animate={{ opacity: [0.25, 1, 0.25], y: [0, -3, 0] }}
                    transition={{ duration: 1.1, repeat: Infinity, delay: index * 0.16 }}
                  />
                ))}
              </div>
            </>
          )}

          <p className="mt-6 inline-flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald-400" />
            One-time code · http-only session
          </p>
        </div>
      </motion.div>
    </div>
  );
}
