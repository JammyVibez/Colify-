"use client";

import * as React from "react";
import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function CopyField({
  label,
  value,
  secret = false,
  mono = true,
  className,
}: {
  label?: string;
  value?: string | null;
  secret?: boolean;
  mono?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const [revealed, setRevealed] = React.useState(!secret);

  const copy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy", { description: "Select the value and copy it manually." });
    }
  };

  return (
    <div className={cn("min-w-0", className)}>
      {label ? (
        <p className="mb-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
      ) : null}
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-1 px-2.5 py-1.5">
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-[12px]",
            mono && "font-mono text-[11px]",
            !value && "text-muted-foreground",
          )}
        >
          {value ? (revealed ? value : "•".repeat(Math.min(28, value.length))) : "Not set"}
        </span>
        {secret && value ? (
          <button
            type="button"
            onClick={() => setRevealed((current) => !current)}
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={revealed ? "Hide value" : "Show value"}
          >
            {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void copy()}
          disabled={!value}
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
          aria-label="Copy value"
        >
          {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
        </button>
      </div>
    </div>
  );
}
