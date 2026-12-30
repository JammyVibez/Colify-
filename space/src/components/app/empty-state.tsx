import Link from "next/link";
import { ArrowRight, Boxes, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  icon: Icon = Boxes,
  title,
  description,
  actionHref,
  actionLabel,
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface-1/60 px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl border border-border bg-surface-2 text-foreground">
        <Icon className="size-5" />
      </span>
      <h3 className="mt-4 text-base font-semibold tracking-tight">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
      {actionHref && actionLabel && (
        <Button asChild className="mt-5" size="sm">
          <Link href={actionHref}>
            {actionLabel}
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      )}
    </div>
  );
}
