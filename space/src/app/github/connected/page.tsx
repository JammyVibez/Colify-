"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GitHubConnectedPage() {
  const [state, setState] = React.useState<{ status: string; reason: string | null; returnTo: string }>({
    status: "pending",
    reason: null,
    returnTo: "/settings",
  });
  const [hasOpener, setHasOpener] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("github") === "connected" ? "connected" : "error";
    const reason = params.get("reason");
    const returnTo = params.get("return_to") || "/settings";
    setState({ status, reason, returnTo });
    setHasOpener(Boolean(window.opener));

    window.opener?.postMessage(
      { type: "space:github", status, reason, returnTo },
      window.location.origin,
    );
    if (window.opener) {
      const timer = window.setTimeout(() => window.close(), 900);
      return () => window.clearTimeout(timer);
    }
  }, []);

  const pending = state.status === "pending";
  const connected = state.status === "connected";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-7 text-center backdrop-blur-xl">
        <span
          className={
            pending
              ? "mx-auto flex size-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-foreground"
              : connected
                ? "mx-auto flex size-14 items-center justify-center rounded-2xl border border-success/30 bg-success/10 text-success"
                : "mx-auto flex size-14 items-center justify-center rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive"
          }
        >
          {pending ? (
            <Loader2 className="size-7 animate-spin" />
          ) : connected ? (
            <CheckCircle2 className="size-7" />
          ) : (
            <CircleAlert className="size-7" />
          )}
        </span>
        <h1 className="mt-5 text-xl font-semibold tracking-tight">
          {pending ? "Finishing GitHub connection" : connected ? "GitHub connected" : "GitHub connection failed"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {pending
            ? "Hold on while Space reads the result from GitHub."
            : connected
              ? "You can close this window and pick a repository in Space."
              : state.reason || "GitHub did not finish the connection. Try again from Space."}
        </p>
        {!hasOpener && (
          <Button asChild className="mt-5 w-full">
            <Link href={state.returnTo}>
              {!connected ? <Loader2 className="size-4" /> : null}
              Back to Space
            </Link>
          </Button>
        )}
      </div>
    </main>
  );
}
