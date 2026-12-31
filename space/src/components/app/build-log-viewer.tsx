"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Search,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DeployStatusBadge } from "./status-badge";
import { DeploymentProgressPanel } from "./deployment-progress-panel";
import { useDeploymentStream } from "@/lib/use-deployment-stream";
import type { DeploymentLogLine } from "@/lib/types";
import { cn } from "@/lib/utils";

function normalizeEntry(item: unknown): DeploymentLogLine[] {
  if (typeof item === "string") {
    return item ? [{ output: item, type: "stdout" }] : [];
  }
  if (!item || typeof item !== "object") return [];
  const record = item as Record<string, unknown>;
  if (record.hidden === true) return [];
  const output = typeof record.output === "string" ? record.output : "";
  if (!output) return [];

  return [
    {
      output,
      type: typeof record.type === "string" ? record.type : "stdout",
      timestamp: typeof record.timestamp === "string" ? record.timestamp : undefined,
      command: typeof record.command === "string" ? record.command : null,
      order: typeof record.order === "number" ? record.order : undefined,
    },
  ];
}

function parseLogs(raw: unknown): DeploymentLogLine[] {
  if (Array.isArray(raw)) return raw.flatMap(normalizeEntry);
  if (typeof raw !== "string") return [];

  const trimmed = raw.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) return parsed.flatMap(normalizeEntry);
    } catch {
      // Fall through to plain text.
    }
  }

  return trimmed
    ? trimmed.split(/\r?\n/).map((line) => ({ output: line, type: "stdout" as const }))
    : [];
}

function isErrorEntry(entry: DeploymentLogLine) {
  return /\b(error|failed|failure|exception|fatal|panic|traceback)\b|npm ERR|ELIFECYCLE|exit code [1-9]/i.test(
    `${entry.command ?? ""} ${entry.output}`,
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const parts = text.split(new RegExp(`(${escapeRegExp(query.trim())})`, "ig"));
  const needle = query.trim().toLowerCase();

  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === needle ? (
          <mark key={index} className="rounded bg-amber-400/30 px-0.5 text-inherit">
            {part}
          </mark>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

export function BuildLogViewer({
  open,
  onOpenChange,
  deploymentUuid,
  initialLogs,
  initialStatus,
  applicationName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deploymentUuid: string;
  initialLogs?: unknown;
  initialStatus?: string | null;
  applicationName?: string | null;
}) {
  const [entries, setEntries] = React.useState<DeploymentLogLine[]>(() => parseLogs(initialLogs));
  const [status, setStatus] = React.useState<string | null>(initialStatus ?? null);
  const [query, setQuery] = React.useState("");
  const [errorsOnly, setErrorsOnly] = React.useState(false);
  const [follow, setFollow] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<"all" | "errors" | null>(null);
  const active = ["queued", "in_progress", "running"].includes(String(status ?? "").toLowerCase());
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const { progress, connected, error: streamError } = useDeploymentStream(deploymentUuid, open);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/coolify/deployments/${encodeURIComponent(deploymentUuid)}`, {
        cache: "no-store",
      });
      const body = (await res.json().catch(() => ({}))) as {
        logs?: unknown;
        status?: string | null;
        message?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(body.error || body.message || "Could not load the build log.");
      setEntries(parseLogs(body.logs));
      setStatus(body.status ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the build log.");
    } finally {
      setLoading(false);
    }
  }, [deploymentUuid]);

  React.useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  React.useEffect(() => {
    if (!progress) return;
    setStatus(progress.status);
    if (progress.logs) setEntries(parseLogs(progress.logs));
    setError(null);
  }, [progress]);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (errorsOnly && !isErrorEntry(entry)) return false;
      if (!needle) return true;

      return `${entry.command ?? ""} ${entry.output}`.toLowerCase().includes(needle);
    });
  }, [entries, errorsOnly, query]);

  const errorCount = React.useMemo(() => entries.filter(isErrorEntry).length, [entries]);

  React.useEffect(() => {
    const container = scrollRef.current;
    if (follow && open && container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [filtered.length, follow, open]);

  const copy = async (mode: "all" | "errors") => {
    const selected = mode === "errors" ? entries.filter(isErrorEntry) : entries;
    if (selected.length === 0) {
      toast.info(mode === "errors" ? "No errors found in this build." : "This build has no log lines yet.");
      return;
    }

    try {
      await navigator.clipboard.writeText(selected.map((entry) => entry.output).join("\n"));
      setCopied(mode);
      window.setTimeout(() => setCopied(null), 1600);
      toast.success(mode === "errors" ? "Error lines copied" : "Build log copied");
    } catch {
      toast.error("Could not copy", { description: "Your browser blocked clipboard access." });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
            <div className="min-w-0">
              <DialogTitle className="flex items-center gap-2 text-[16px]">
                <Terminal className="size-4 text-muted-foreground" />
                Build log
              </DialogTitle>
              <DialogDescription className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                <span className="font-mono">{deploymentUuid.slice(0, 12)}</span>
                {applicationName ? <span>· {applicationName}</span> : null}
                {status ? <DeployStatusBadge status={status} /> : null}
                <span>· {entries.length} lines</span>
              </DialogDescription>
            </div>
            <div className="flex items-center gap-1.5">
              {loading && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
              <Button type="button" size="xs" variant="ghost" onClick={() => void load()} disabled={loading}>
                <RefreshCw className={cn("size-3", loading && "animate-spin")} />
                Refresh
              </Button>
            </div>
          </div>
        </DialogHeader>

        {progress ? (
          <div className="border-b border-border px-5 py-2.5">
            <DeploymentProgressPanel progress={progress} compact />
            {connected && !progress.is_final ? (
              <p className="mt-1.5 flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                live stream
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-1 px-5 py-2.5">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the build log…"
              className="h-8 pl-8 text-[12px]"
            />
          </div>
          <Button
            type="button"
            size="xs"
            variant={errorsOnly ? "secondary" : "outline"}
            onClick={() => setErrorsOnly((value) => !value)}
          >
            <AlertTriangle className="size-3" />
            Errors only
            {errorCount > 0 && (
              <span className="ml-1 rounded bg-destructive/10 px-1 font-mono text-[9.5px] text-destructive">
                {errorCount}
              </span>
            )}
          </Button>
          <Button type="button" size="xs" variant="outline" onClick={() => void copy("errors")}>
            {copied === "errors" ? <Check className="size-3" /> : <Copy className="size-3" />}
            Copy errors
          </Button>
          <Button type="button" size="xs" variant="outline" onClick={() => void copy("all")}>
            {copied === "all" ? <Check className="size-3" /> : <Copy className="size-3" />}
            Copy all
          </Button>
          <div className="ml-auto flex items-center gap-2 text-[11.5px] text-muted-foreground">
            <Switch checked={follow} onCheckedChange={setFollow} aria-label="Follow new log lines" />
            Follow
          </div>
        </div>

        {(error || streamError) && (
          <p className="border-b border-destructive/30 bg-destructive/5 px-5 py-2.5 text-[12px] text-destructive">
            {error || streamError}
          </p>
        )}

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-auto bg-[#0a0a0c] px-4 py-3 font-mono text-[11.5px] leading-[1.65] text-zinc-300"
        >
          {filtered.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center text-zinc-500">
              {active ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  <p>Waiting for the build to write logs…</p>
                </>
              ) : (
                <>
                  <Terminal className="size-5" />
                  <p>{entries.length === 0 ? "This deployment has no logs." : "No lines match this filter."}</p>
                </>
              )}
            </div>
          ) : (
            <>
              {filtered.map((entry, index) => {
                const isError = isErrorEntry(entry);
                const isStderr = !isError && entry.type === "stderr";
                return (
                  <div
                    key={`${entry.order ?? index}-${index}`}
                    className={cn(
                      "group flex gap-3 rounded px-1.5 py-0.5 transition-colors hover:bg-white/[0.035]",
                      isError && "bg-red-500/[0.07]",
                    )}
                  >
                    <span className="w-8 shrink-0 select-none text-right text-[10px] text-zinc-600">
                      {entry.order ?? index + 1}
                    </span>
                    <div className="min-w-0 flex-1 whitespace-pre-wrap break-words">
                      {entry.command ? (
                        <div className="text-sky-300/90">
                          <span className="mr-1.5 text-zinc-600">$</span>
                          <Highlight text={entry.command} query={query} />
                        </div>
                      ) : null}
                      <div className={cn(isError ? "text-red-300" : isStderr && "text-amber-200/75")}>
                        <Highlight text={entry.output} query={query} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-1 px-5 py-2 text-[11px] text-muted-foreground">
          <span>
            {query || errorsOnly
              ? `${filtered.length} of ${entries.length} lines`
              : `${entries.length} lines`}
            {active ? " · live stream" : ""}
          </span>
          <span className="flex items-center gap-1.5">
            <Badge variant="outline" className="font-mono text-[9.5px]">
              {active ? "live" : "snapshot"}
            </Badge>
            {errorCount > 0 ? `${errorCount} error line${errorCount === 1 ? "" : "s"}` : "No errors"}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
