"use client";

import * as React from "react";
import { Loader2, RefreshCw, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const POLL_MS = 2000;

function parseLogs(data: unknown): string {
  if (typeof data === "string") return data;
  if (Array.isArray(data)) {
    return data
      .map((entry) => {
        if (typeof entry === "string") return entry;
        if (entry && typeof entry === "object") {
          const e = entry as Record<string, unknown>;
          return String(e.output ?? e.line ?? e.message ?? JSON.stringify(e));
        }
        return String(entry);
      })
      .join("\n");
  }
  if (data && typeof data === "object") {
    const e = data as Record<string, unknown>;
    return String(e.logs ?? e.output ?? e.message ?? "");
  }
  return "";
}

export function LogsPanel({ applicationUuid, endpoint }: { applicationUuid: string; endpoint?: string }) {
  const [text, setText] = React.useState<string>("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [updatedAt, setUpdatedAt] = React.useState<Date | null>(null);
  const [live, setLive] = React.useState(false);

  const load = React.useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/coolify/${endpoint ?? `applications/${encodeURIComponent(applicationUuid)}/logs`}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          let backendMessage: string | null = null;
          try {
            const errBody = (await res.json()) as { error?: string; message?: string };
            backendMessage = errBody.error || errBody.message || null;
          } catch {
            backendMessage = null;
          }
          throw new Error(
            res.status === 403
              ? "This token cannot read logs. It needs the read:sensitive ability."
              : backendMessage || "Could not load logs.",
          );
        }
        const data: unknown = await res.json();
        setText(parseLogs(data));
        setError(null);
        setLoaded(true);
        setUpdatedAt(new Date());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load logs.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [applicationUuid, endpoint],
  );

  React.useEffect(() => {
    if (endpoint) {
      void load();
      return;
    }

    let cancelled = false;
    let controller: AbortController | null = null;
    let retry: number | null = null;

    const connect = async () => {
      controller = new AbortController();
      try {
        const res = await fetch(`/api/coolify/space/ops/logs/${encodeURIComponent(applicationUuid)}`, {
          headers: { Accept: "text/event-stream" },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error("Log stream unavailable");
        setLive(true);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";
          for (const frame of frames) {
            const event = frame
              .split("\n")
              .find((line) => line.startsWith("event:"))
              ?.slice(6)
              .trim();
            const data = frame
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim())
              .join("");
            if (!data || data === "{}") continue;
            try {
              const parsed = JSON.parse(data) as { logs?: string; error?: string };
              if (event === "error" || parsed.error) {
                setError(parsed.error ?? "Could not read logs.");
                continue;
              }
              if (typeof parsed.logs === "string") {
                setText(parsed.logs);
                setError(null);
                setLoaded(true);
                setUpdatedAt(new Date());
              }
            } catch {
              // Ignore malformed frames; the next snapshot replaces them.
            }
          }
        }
      } catch {
        setLive(false);
      } finally {
        if (!cancelled) {
          retry = window.setTimeout(() => void connect(), 3000);
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      controller?.abort();
      if (retry) window.clearTimeout(retry);
    };
  }, [applicationUuid, endpoint, load]);

  React.useEffect(() => {
    if (!endpoint) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(true);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [endpoint, load]);

  const lines = text ? text.split("\n") : [];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <Terminal className="size-4 text-foreground" />
            Runtime logs
          </h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {endpoint
              ? "Latest output from the container. Refreshes every 2 seconds."
              : "Live output from the container, streamed over SSE."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!endpoint && (
            <Badge variant={live ? "success" : "outline"} className="gap-1.5 font-mono text-[10px]">
              <span className={`size-1.5 rounded-full ${live ? "animate-pulse bg-emerald-400" : "bg-amber-400"}`} />
              {live ? "live" : "reconnecting"}
            </Badge>
          )}
          {updatedAt && (
            <Badge variant="outline" className="font-mono text-[10px]">
              updated {updatedAt.toLocaleTimeString([], { hour12: false })}
            </Badge>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-2.5 text-[13px] text-foreground dark:text-foreground">
          {error}
        </div>
      )}

      <div className="relative overflow-hidden rounded-xl border border-border bg-[#070818] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#ff5f57]/80" />
            <span className="size-2 rounded-full bg-[#febc2e]/80" />
            <span className="size-2 rounded-full bg-[#28c840]/80" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
            {applicationUuid}
          </span>
        </div>
        <div className="max-h-[420px] overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-white/75">
          {loading && !loaded ? (
            <div className="flex items-center gap-2 py-8 text-white/50">
              <Loader2 className="size-3.5 animate-spin" />
              Fetching logs...
            </div>
          ) : lines.length === 0 ? (
            <div className="py-8 text-center text-white/45">
              No logs yet. Trigger a deploy or send some traffic.
            </div>
          ) : (
            <pre className="whitespace-pre-wrap break-words">
              {lines.map((line, i) => (
                <div key={i} className="flex gap-4">
                  <span className="w-6 shrink-0 select-none text-right text-white/20">{i + 1}</span>
                  <span
                    className={
                      line.includes("200") || /\bOK\b/.test(line)
                        ? "text-foreground"
                        : /error|failed|exception/i.test(line)
                          ? "text-foreground"
                          : undefined
                    }
                  >
                    {line}
                  </span>
                </div>
              ))}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
