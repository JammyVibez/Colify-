import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type SummaryItem = {
  label: string;
  value: string | number;
  detail?: string;
  icon: LucideIcon;
  tone?: "default" | "success" | "warning" | "danger";
  href?: string;
};

const tones = {
  default: "bg-surface-2 text-foreground",
  success: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  warning: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  danger: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
} as const;

function SummaryCell({ item }: { item: SummaryItem }) {
  const Icon = item.icon;
  const content = (
    <>
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border border-border", tones[item.tone ?? "default"])}>
        <Icon className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[9px] uppercase tracking-[0.13em] text-muted-foreground">
          {item.label}
        </span>
        <span className="mt-0.5 flex items-baseline gap-1.5">
          <span className="text-[17px] font-semibold leading-none tabular-nums">{item.value}</span>
          {item.detail ? <span className="truncate text-[10.5px] text-muted-foreground">{item.detail}</span> : null}
        </span>
      </span>
      {item.href ? <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/60" /> : null}
    </>
  );

  if (item.href) {
    return (
      <Link
        href={item.href}
        className="group flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors hover:border-foreground/20 hover:bg-surface-1"
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5">
      {content}
    </div>
  );
}

export function SummaryStrip({ items, className }: { items: SummaryItem[]; className?: string }) {
  return (
    <div className={cn("mb-4 grid grid-cols-2 gap-2 sm:mb-5 sm:grid-cols-4", className)}>
      {items.map((item) => (
        <SummaryCell key={item.label} item={item} />
      ))}
    </div>
  );
}
