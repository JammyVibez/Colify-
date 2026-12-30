"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUp, Bot, Loader2, Lock, Rocket, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { PlanId } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  applicationUuid?: string | null;
  applicationName?: string | null;
  deploymentUuid?: string | null;
  logs?: string | null;
  action?: string | null;
};

const suggestions = [
  "Why did my last deploy fail?",
  "Rollback my-app",
  "What will this month cost?",
  "Show platform status",
];

export function AssistantView({ plan }: { plan: PlanId }) {
  const enabled = plan === "pro" || plan === "enterprise";
  const [prompt, setPrompt] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [messages, setMessages] = React.useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "I am the Space operator. I can deploy a repository, diagnose a failed build, roll back a release, read logs, and explain this month's cost. What should I look at?",
    },
  ]);

  const send = async (text: string) => {
    const value = text.trim();
    if (!value || busy || !enabled) return;
    setPrompt("");
    setBusy(true);
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: value }]);
    try {
      const res = await fetch("/api/coolify/space/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: value }),
      });
      const body = (await res.json()) as {
        reply?: string;
        message?: string;
        error?: string;
        code?: string;
        action?: string;
        data?: {
          application_uuid?: string;
          application_name?: string;
          deployment_uuid?: string;
          logs?: string;
        };
      };
      if (!res.ok) {
        if (body.code === "assistant_pro_only") {
          throw new Error(body.message || "The AI assistant is a Pro feature.");
        }
        throw new Error(body.message || body.error || "The assistant could not answer.");
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: body.reply || "Done.",
          applicationUuid: body.data?.application_uuid ?? null,
          applicationName: body.data?.application_name ?? null,
          deploymentUuid: body.data?.deployment_uuid ?? null,
          logs: body.data?.logs ?? null,
          action: body.action ?? null,
        },
      ]);
      if (body.action === "deploy" || body.action === "rollback") {
        toast.success(body.action === "rollback" ? "Rollback queued" : "Deployment queued", {
          description: body.data?.application_name || "Your app is building.",
        });
      }
      if (body.action === "cost") {
        toast.message("Cost estimate ready", { description: "Open Usage for the full line-item view." });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "The assistant could not answer.";
      toast.error("Assistant error", { description: message });
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: "assistant", text: message },
      ]);
    } finally {
      setBusy(false);
    }
  };

  if (!enabled) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-7 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-border bg-surface-2">
          <Lock className="size-5" />
        </span>
        <div className="mt-4 flex items-center justify-center gap-2">
          <h2 className="text-lg font-semibold tracking-tight">AI assistant</h2>
          <Badge variant="outline">Pro</Badge>
        </div>
        <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-muted-foreground">
          The Space AI assistant is part of the Pro plan. It can deploy repositories, redeploy apps, and show status
          from one prompt. Ask the Space team to move your workspace to Pro.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/billing">View plans</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/deploy">Deploy manually</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-cosmic text-white">
            <Sparkles className="size-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight">Space AI assistant</h2>
              <Badge variant="outline">Pro</Badge>
            </div>
            <p className="text-[12px] text-muted-foreground">
              Diagnose, roll back, read logs, and estimate cost from one prompt.
            </p>
          </div>
        </div>
      </div>

      <div className="min-h-[320px] space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn("flex gap-2.5", message.role === "user" ? "justify-end" : "justify-start")}
          >
            {message.role === "assistant" && (
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2">
                <Bot className="size-3.5" />
              </span>
            )}
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                message.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-surface-1",
              )}
            >
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
              {message.logs ? (
                <pre className="mt-2 max-h-56 overflow-auto rounded-lg border border-border bg-[#070818] p-3 font-mono text-[10.5px] leading-relaxed text-white/70">
                  {message.logs}
                </pre>
              ) : null}
              {message.applicationUuid && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link
                    href={`/applications/${encodeURIComponent(message.applicationUuid)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-[11.5px] font-medium hover:bg-surface-2"
                  >
                    <Rocket className="size-3" />
                    Open {message.applicationName || "application"}
                  </Link>
                  {message.deploymentUuid && (
                    <Link
                      href="/deployments"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-[11.5px] font-medium hover:bg-surface-2"
                    >
                      View deployments
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            Space assistant is working...
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {suggestions.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setPrompt(item)}
            disabled={busy}
            className="rounded-full border border-border bg-surface-1 px-3 py-1.5 text-[11.5px] text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-50"
          >
            {item}
          </button>
        ))}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void send(prompt);
        }}
        className="flex items-end gap-2 rounded-2xl border border-border bg-card p-2.5"
      >
        <Textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send(prompt);
            }
          }}
          placeholder="Ask why a deploy failed, roll back an app, or ask about cost"
          rows={2}
          className="min-h-[44px] resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
          disabled={busy}
        />
        <Button type="submit" size="icon" disabled={busy || !prompt.trim()} aria-label="Send message">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
        </Button>
      </form>
    </div>
  );
}
