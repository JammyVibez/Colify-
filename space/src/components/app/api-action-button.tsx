"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";

type Props = {
  endpoint: string;
  method?: "POST" | "PATCH" | "DELETE" | "PUT";
  body?: Record<string, unknown>;
  successTitle: string;
  successDescription?: string;
  errorFallback?: string;
  pendingLabel?: string;
  children: React.ReactNode;
  onDone?: (data: unknown) => void;
} & Omit<ButtonProps, "onClick" | "children">;

export function ApiActionButton({
  endpoint,
  method = "POST",
  body,
  successTitle,
  successDescription,
  errorFallback = "The request failed.",
  pendingLabel,
  children,
  onDone,
  ...buttonProps
}: Props) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  const run = async () => {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/coolify/${endpoint.replace(/^\/+/, "")}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      let data: Record<string, unknown> = {};
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        data = {};
      }

      if (!res.ok) {
        const message =
          (typeof data.error === "string" && data.error) ||
          (typeof data.message === "string" && data.message) ||
          (Array.isArray(data.deployments) &&
            typeof (data.deployments[0] as { message?: string })?.message === "string" &&
            (data.deployments[0] as { message: string }).message) ||
          errorFallback;
        toast.error("Request failed", { description: message });
        return;
      }

      toast.success(successTitle, { description: successDescription });
      onDone?.(data);
      router.refresh();
    } catch {
      toast.error("Network error", { description: errorFallback });
    } finally {
      setPending(false);
    }
  };

  return (
    <Button type="button" onClick={() => void run()} disabled={pending || buttonProps.disabled} {...buttonProps}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          {pendingLabel || children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
