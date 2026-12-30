"use client";

import * as React from "react";
import type { LiveSnapshot } from "@/lib/types";

/**
 * Reads the Space server-sent event stream. The stream sends a snapshot when
 * something changes and a heartbeat otherwise, so the dashboard stays cheap.
 */
export function useSpaceLive(enabled = true) {
  const [snapshot, setSnapshot] = React.useState<LiveSnapshot | null>(null);
  const [connected, setConnected] = React.useState(false);

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let controller: AbortController | null = null;
    let retry: number | null = null;
    let retryDelay = 3000;

    const connect = async () => {
      controller = new AbortController();
      try {
        const res = await fetch("/api/coolify/space/ops/live", {
          headers: { Accept: "text/event-stream" },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error("Live stream unavailable");
        setConnected(true);
        retryDelay = 3000;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";
          for (const event of events) {
            const data = event
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim())
              .join("");
            if (!data) continue;
            try {
              const parsed = JSON.parse(data) as LiveSnapshot | { at: string };
              if ("deployments" in parsed && "cost" in parsed) {
                setSnapshot(parsed);
              }
            } catch {
              // Ignore malformed frames; the next snapshot will replace them.
            }
          }
        }
      } catch {
        setConnected(false);
        retryDelay = Math.min(retryDelay * 2, 30_000);
      } finally {
        if (!cancelled) {
          retry = window.setTimeout(() => void connect(), retryDelay);
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      controller?.abort();
      if (retry) window.clearTimeout(retry);
    };
  }, [enabled]);

  return { snapshot, connected };
}
