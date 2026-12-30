import { Badge } from "@/components/ui/badge";
import { deploymentBadge, deploymentKind, resourceState, statusLabel } from "@/lib/status";
import { cn } from "@/lib/utils";

export function DeployStatusBadge({ status }: { status?: string | null }) {
  const kind = deploymentKind(status);
  const { variant, label } = deploymentBadge(kind);
  return (
    <Badge variant={variant} className="gap-1.5">
      <span
        className={cn(
          "size-1.5 rounded-full",
          kind === "success" && "bg-foreground",
          kind === "failed" && "bg-foreground",
          kind === "running" && "animate-pulse bg-zinc-400",
          kind === "queued" && "bg-foreground",
          kind === "cancelled" && "bg-muted-foreground",
          kind === "unknown" && "bg-muted-foreground",
        )}
      />
      {label}
    </Badge>
  );
}

export function ResourceStatusBadge({ status }: { status?: string | null }) {
  const state = resourceState(status);
  return (
    <Badge
      variant={
        state === "running" ? "success" : state === "deploying" ? "primary" : state === "stopped" ? "danger" : "outline"
      }
      className="gap-1.5"
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          state === "running" && "bg-foreground",
          state === "deploying" && "animate-pulse bg-zinc-400",
          state === "stopped" && "bg-foreground",
          state === "unknown" && "bg-muted-foreground",
        )}
      />
      {state === "running" ? "Running" : state === "deploying" ? "Deploying" : state === "stopped" ? "Stopped" : statusLabel(status)}
    </Badge>
  );
}

export function StatusDot({
  tone = "success",
  pulse = false,
  className,
}: {
  tone?: "success" | "danger" | "warning" | "muted" | "primary";
  pulse?: boolean;
  className?: string;
}) {
  const color =
    tone === "success"
      ? "bg-foreground"
      : tone === "danger"
        ? "bg-foreground"
        : tone === "warning"
          ? "bg-foreground"
          : tone === "primary"
            ? "bg-zinc-400"
            : "bg-muted-foreground/50";
  return (
    <span className={cn("relative flex size-2 shrink-0", className)}>
      {pulse && <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", color)} />}
      <span className={cn("relative inline-flex size-2 rounded-full", color)} />
    </span>
  );
}
