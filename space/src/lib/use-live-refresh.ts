"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/**
 * Refresh server components on an interval while the tab is visible.
 * Keeps the dashboard close to real time without websockets.
 */
export function useLiveRefresh(intervalMs = 15_000, enabled = true) {
  const router = useRouter();

  React.useEffect(() => {
    if (!enabled) return;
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
  }, [router, intervalMs, enabled]);
}
