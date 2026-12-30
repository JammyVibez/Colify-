"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function OneClickRecovery({
  applicationUuid,
  label = "Recover",
  compact = false,
  variant = "secondary",
}: {
  applicationUuid: string;
  label?: string;
  compact?: boolean;
  variant?: "default" | "secondary" | "outline" | "ghost";
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  const recover = async () => {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/coolify/space/ops/applications/${encodeURIComponent(applicationUuid)}/recover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = (await res.json()) as { message?: string; error?: string; commit?: string; deployment_uuid?: string };
      if (!res.ok) throw new Error(body.error || body.message || "Could not queue the recovery.");
      toast.success("Recovery queued", {
        description: body.commit
          ? `Rolling back to ${body.commit.slice(0, 7)} without a rebuild.`
          : "The previous release is starting.",
      });
      router.refresh();
    } catch (err) {
      toast.error("Recovery failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={compact ? "icon" : "sm"}
      onClick={() => void recover()}
      disabled={pending}
      title="Recover the previous release"
    >
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
      {compact ? null : label}
    </Button>
  );
}
