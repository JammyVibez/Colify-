"use client";

import * as React from "react";
import { Github, Loader2 } from "lucide-react";
import type { SocialProviderOption } from "@/lib/coolify";
import { cn } from "@/lib/utils";

type Props = {
  providers?: Record<string, SocialProviderOption>;
  from: "login" | "register";
  onUnavailable: (message: string) => void;
  disabled?: boolean;
};

const order = ["google", "github", "bitbucket"] as const;

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.44H12v4.62h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.8Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.29A7.22 7.22 0 0 1 4.91 12c0-.8.14-1.57.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44A11.53 11.53 0 0 0 12 0 12 12 0 0 0 1.29 6.61l4 3.1C6.23 6.88 8.88 4.77 12 4.77Z" />
    </svg>
  );
}

function BitbucketIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path fill="#2684FF" d="M.78 1.2a.78.78 0 0 0-.77.9l3.26 19.76c.06.36.37.63.74.63h15.98c.27 0 .5-.19.54-.46l3.28-19.93a.78.78 0 0 0-.77-.9H.78Zm14.4 14.58H8.88L7.7 9.6h7.54l-.06 6.18Z" />
    </svg>
  );
}

function ProviderIcon({ id }: { id: string }) {
  if (id === "google") return <GoogleIcon />;
  if (id === "bitbucket") return <BitbucketIcon />;
  return <Github className="size-4" />;
}

export function SocialButtons({ providers, from, onUnavailable, disabled }: Props) {
  const [pending, setPending] = React.useState<string | null>(null);

  const start = (id: string, option?: SocialProviderOption) => {
    if (!option?.enabled || !option.start_url) {
      onUnavailable(`${option?.label ?? "This provider"} sign-in is not configured yet.`);
      return;
    }

    const url = new URL(option.start_url);
    url.searchParams.set("from", from);
    setPending(id);
    window.location.assign(url.toString());
  };

  return (
    <div className="grid gap-2.5 sm:grid-cols-3">
      {order.map((id) => {
        const option = providers?.[id];
        const label = option?.label ?? id[0].toUpperCase() + id.slice(1);
        const busy = pending === id;

        return (
          <button
            key={id}
            type="button"
            onClick={() => start(id, option)}
            disabled={disabled || pending !== null}
            aria-busy={busy}
            className={cn(
              "group relative flex h-10 items-center justify-center gap-2 overflow-hidden rounded-xl border border-border bg-surface-1 px-3 text-[12.5px] font-medium text-foreground transition-all",
              "hover:-translate-y-px hover:border-foreground/25 hover:bg-surface-2 hover:shadow-[0_10px_30px_-18px_rgba(0,0,0,0.8)]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-60",
            )}
            aria-label={`Continue with ${label}`}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ProviderIcon id={id} />}
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
