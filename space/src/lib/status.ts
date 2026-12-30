import type { DeploymentStatusKind } from "./types";

export function deploymentKind(status?: string | null): DeploymentStatusKind {
  const s = (status || "").toLowerCase();
  if (["finished", "success", "succeeded", "healthy"].some((v) => s === v || s.startsWith(`${v}:`))) {
    return "success";
  }
  if (["failed", "error", "exited", "unhealthy", "crashed"].some((v) => s === v || s.startsWith(`${v}`))) {
    return "failed";
  }
  if (["in_progress", "running", "building", "deploying", "starting", "restarting"].some((v) => s === v || s.startsWith(v))) {
    return "running";
  }
  if (["queued", "pending", "waiting", "scheduled"].some((v) => s === v || s.startsWith(v))) {
    return "queued";
  }
  if (["cancelled", "canceled", "skipped"].some((v) => s === v || s.startsWith(v))) {
    return "cancelled";
  }
  return "unknown";
}

export function resourceState(status?: string | null): "running" | "stopped" | "deploying" | "unknown" {
  const s = (status || "").toLowerCase();
  if (!s) return "unknown";
  if (s.startsWith("running") || s === "healthy" || s === "online") return "running";
  if (s.startsWith("exited") || s.startsWith("stopped") || s.startsWith("offline") || s === "unhealthy") {
    return "stopped";
  }
  if (s.startsWith("starting") || s.startsWith("restarting") || s.startsWith("deploying")) return "deploying";
  return "unknown";
}

export function statusLabel(status?: string | null) {
  if (!status) return "Unknown";
  const raw = status.split(":")[0] ?? status;
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function deploymentBadge(kind: DeploymentStatusKind): {
  variant: "success" | "danger" | "primary" | "warning" | "outline";
  label: string;
} {
  switch (kind) {
    case "success":
      return { variant: "success", label: "Ready" };
    case "failed":
      return { variant: "danger", label: "Failed" };
    case "running":
      return { variant: "primary", label: "Deploying" };
    case "queued":
      return { variant: "warning", label: "Queued" };
    case "cancelled":
      return { variant: "outline", label: "Cancelled" };
    default:
      return { variant: "outline", label: "Unknown" };
  }
}

export function resourceKindLabel(type?: string | null) {
  const t = (type || "").toLowerCase();
  if (t.includes("application")) return "Application";
  if (t.includes("service")) return "Service";
  if (t.includes("postgres")) return "PostgreSQL";
  if (t.includes("mysql")) return "MySQL";
  if (t.includes("mariadb")) return "MariaDB";
  if (t.includes("mongo")) return "MongoDB";
  if (t.includes("redis")) return "Redis";
  if (t.includes("clickhouse")) return "ClickHouse";
  if (t.includes("dragonfly")) return "Dragonfly";
  if (t.includes("keydb")) return "KeyDB";
  if (t.includes("sqlite")) return "SQLite";
  return t ? t.replace(/\b\w/g, (c) => c.toUpperCase()) : "Resource";
}
