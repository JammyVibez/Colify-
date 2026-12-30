"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSpaceLive } from "@/lib/use-space-live";

/**
 * Refresh server components when the SSE snapshot changes, with a slow polling
 * fallback for environments where the stream is blocked by a proxy.
 */
export function useLiveRefresh(intervalMs = 15_000, enabled = true) {
  const router = useRouter();
  const { snapshot, connected } = useSpaceLive(enabled);
  const previous = React.useRef<string | null>(null);

  const signature = React.useMemo(() => {
    if (!snapshot) return null;
    return JSON.stringify({
      deployments: snapshot.deployments.map((item) => [item.uuid, item.status]),
      applications: snapshot.applications?.map((item) => [item.uuid, item.status]) ?? [],
      services: snapshot.services?.map((item) => [item.uuid, item.status]) ?? [],
      previews: snapshot.previews?.map((item) => [item.uuid, item.status]) ?? [],
      alerts: snapshot.alerts.map((item) => item.uuid),
      cost: [snapshot.cost.subtotal_cents, snapshot.cost.forecast_cents, snapshot.cost.budget.cap_reached],
    });
  }, [snapshot]);

  React.useEffect(() => {
    if (!enabled || !signature) return;
    if (previous.current === null) {
      previous.current = signature;
      return;
    }
    if (previous.current === signature) return;
    previous.current = signature;
    if (document.visibilityState === "visible") {
      router.refresh();
    }
  }, [enabled, router, signature]);

  React.useEffect(() => {
    if (!enabled || connected) return;
    const tick = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };
    const id = window.setInterval(tick, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, intervalMs, enabled, connected]);

  return { connected, snapshot };
}
