"use client";

import * as React from "react";
import type { DeploymentProgress } from "@/lib/types";

/**
 * Follows one deployment through the Space event stream. The server sends a snapshot
 * when the status, queue position, elapsed time, or log tail changes, and closes the
 * stream when the deployment is final.
 */
export function useDeploymentStream(uuid: string | null | undefined, enabled = true) {
  const [progress, setProgress] = React.useState<DeploymentProgress | null>(null);
  const [connected, setConnected] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!uuid || !enabled) return;

    let cancelled = false;
    let controller: AbortController | null = null;
    let retry: number | null = null;
    let retryDelay = 2000;
    let finished = false;

    const connect = async () => {
      controller = new AbortController();
      try {
        const res = await fetch(
          `/api/coolify/space/ops/deployments/${encodeURIComponent(uuid)}/stream`,
          {
            headers: { Accept: "text/event-stream" },
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!res.ok || !res.body) throw new Error("Deployment stream unavailable");
        setConnected(true);
        setError(null);
        retryDelay = 2000;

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
            const data = frame
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim())
              .join("");
            if (!data) continue;

            try {
              const parsed = JSON.parse(data) as DeploymentProgress | { at: string };
              if (!("stage" in parsed) || !("uuid" in parsed)) continue;
              setProgress(parsed);
              if (parsed.is_final) {
                finished = true;
                controller?.abort();
                break;
              }
            } catch {
              // Ignore malformed frames. The next snapshot replaces them.
            }
          }
          if (finished) break;
        }
      } catch {
        if (!finished && !cancelled) {
          setConnected(false);
          setError("The live deployment stream dropped. Reconnecting.");
          retryDelay = Math.min(retryDelay * 2, 15_000);
        }
      } finally {
        if (!cancelled && !finished) {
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
  }, [uuid, enabled]);

  return { progress, connected, error };
}
