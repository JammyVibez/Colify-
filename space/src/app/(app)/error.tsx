"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-foreground/30 bg-foreground/10">
          <AlertTriangle className="size-5" />
        </span>
        <h1 className="mt-5 text-xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="mx-auto mt-2 max-w-sm break-anywhere text-sm leading-relaxed text-muted-foreground">
          {error.message || "Space could not load this view. Try again in a moment."}
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[10.5px] text-muted-foreground/70">Ref {error.digest}</p>
        )}
        <Button type="button" size="lg" className="mt-6" onClick={reset}>
          <RefreshCw className="size-4" />
          Try again
        </Button>
      </div>
    </div>
  );
}
