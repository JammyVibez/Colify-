import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(input?: string | null) {
  if (!input) return "—";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = Date.now() - date.getTime();
  const abs = Math.abs(diff);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (abs < minute) return diff >= 0 ? "just now" : "in a moment";
  if (abs < hour) {
    const v = Math.round(abs / minute);
    return diff >= 0 ? `${v}m ago` : `in ${v}m`;
  }
  if (abs < day) {
    const v = Math.round(abs / hour);
    return diff >= 0 ? `${v}h ago` : `in ${v}h`;
  }
  if (abs < 7 * day) {
    const v = Math.round(abs / day);
    return diff >= 0 ? `${v}d ago` : `in ${v}d`;
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Fixed locale and UTC keep server and browser output identical (no hydration mismatch).
export function formatDateTime(input?: string | null) {
  if (!input) return "—";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

export function formatDuration(start?: string | null, end?: string | null) {
  if (!start) return "—";
  const a = new Date(start).getTime();
  const b = end ? new Date(end).getTime() : Date.now();
  if (Number.isNaN(a) || Number.isNaN(b)) return "—";
  const s = Math.max(0, Math.round((b - a) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return `${m}m ${rem}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function hostnameFromUrl(value?: string | null) {
  if (!value) return null;
  try {
    const first = value.split(",")[0]?.trim();
    if (!first) return null;
    const withProto = /^https?:\/\//.test(first) ? first : `https://${first}`;
    return new URL(withProto).hostname;
  } catch {
    return value;
  }
}

export function formatBytes(value?: number | null, suffix = "") {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let amount = Math.max(0, value);
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) {
    amount /= 1024;
    unit += 1;
  }
  const digits = amount >= 100 || unit === 0 ? 0 : amount >= 10 ? 1 : 2;
  return `${amount.toFixed(digits)} ${units[unit]}${suffix}`;
}

export function formatMetric(value?: number | null, unit = "") {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (unit === "B/s") return formatBytes(value, "/s");
  if (unit === "%") return `${value.toFixed(1)}%`;
  if (unit === "MB") return `${value.toFixed(1)} MB`;
  return `${value.toFixed(1)}${unit ? ` ${unit}` : ""}`;
}

export function formatCompactNumber(value?: number | null) {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function pct(used: number, limit: number | null) {
  if (!limit || limit <= 0) return 0;
  return Math.min(100, Math.max(0, (used / limit) * 100));
}

export function humanize(value?: string | null) {
  if (!value) return "—";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
