import {
  Boxes,
  Container,
  Database,
  Layers,
  Server,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function resourceIconFor(type?: string | null): LucideIcon {
  const t = (type || "").toLowerCase();
  if (t.includes("postgres") || t.includes("mysql") || t.includes("maria") || t.includes("mongo") || t.includes("clickhouse") || t.includes("sqlite")) {
    return Database;
  }
  if (t.includes("redis") || t.includes("dragonfly") || t.includes("keydb")) return Layers;
  if (t.includes("service")) return Container;
  if (t.includes("server")) return Server;
  if (t.includes("android")) return Smartphone;
  if (t.includes("application")) return Boxes;
  return Boxes;
}

export function ResourceIcon({
  type,
  className,
  size = "md",
}: {
  type?: string | null;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const Icon = resourceIconFor(type);
  const box = size === "sm" ? "size-8 rounded-lg" : size === "lg" ? "size-12 rounded-2xl" : "size-10 rounded-xl";
  const icon = size === "sm" ? "size-3.5" : size === "lg" ? "size-5" : "size-4.5";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center border border-border bg-gradient-to-br from-primary/20 to-[#a1a1aa]/10 text-foreground shadow-[0_1px_0_rgba(255,255,255,0.06)_inset]",
        box,
        className,
      )}
    >
      <Icon className={icon} />
    </span>
  );
}
