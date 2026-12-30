"use client";

import * as React from "react";
import { BellRing, Check, Loader2, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { SpaceAlertEvent, SpaceAlertRule, SpaceAlertsPayload } from "@/lib/types";
import { cn } from "@/lib/utils";

const TYPES = [
  { value: "deploy_failed", label: "Deployment failed" },
  { value: "deploy_succeeded", label: "Deployment ready" },
  { value: "server_offline", label: "Server offline" },
  { value: "backup_failed", label: "Backup failed" },
  { value: "budget_threshold", label: "Budget threshold" },
  { value: "metric_threshold", label: "Metric threshold" },
];

function timeAgo(value?: string | null) {
  if (!value) return "never";
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function AlertsView({ initial }: { initial: SpaceAlertsPayload | null }) {
  const [rules, setRules] = React.useState<SpaceAlertRule[]>(initial?.rules ?? []);
  const [events, setEvents] = React.useState<SpaceAlertEvent[]>(initial?.events ?? []);
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "Deploy failed",
    type: "deploy_failed",
    target_type: "",
    target_uuid: "",
    metric: "cpu",
    comparator: "gt",
    threshold: "80",
    window_minutes: "15",
    channels: ["email"] as string[],
    webhook_url: "",
  });

  async function refresh() {
    const res = await fetch("/api/coolify/space/ops/alerts", { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as SpaceAlertsPayload;
    setRules(body.rules ?? []);
    setEvents(body.events ?? []);
  }

  async function create() {
    setSaving(true);
    try {
      const res = await fetch("/api/coolify/space/ops/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          threshold: form.threshold ? Number(form.threshold) : null,
          window_minutes: Number(form.window_minutes || "15"),
          target_type: form.target_type || null,
          target_uuid: form.target_uuid || null,
          webhook_url: form.webhook_url || null,
        }),
      });
      const body = (await res.json()) as SpaceAlertRule & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.error || body.message || "Could not create the rule.");
      setOpen(false);
      await refresh();
      toast.success("Alert rule created");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create the rule.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(rule: SpaceAlertRule) {
    const res = await fetch(`/api/coolify/space/ops/alerts/${encodeURIComponent(rule.uuid)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    if (!res.ok) {
      toast.error("Could not update the rule.");
      return;
    }
    setRules((current) => current.map((item) => (item.uuid === rule.uuid ? { ...item, enabled: !item.enabled } : item)));
  }

  async function remove(rule: SpaceAlertRule) {
    const res = await fetch(`/api/coolify/space/ops/alerts/${encodeURIComponent(rule.uuid)}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Could not delete the rule.");
      return;
    }
    setRules((current) => current.filter((item) => item.uuid !== rule.uuid));
    toast.success("Alert rule deleted");
  }

  async function test(rule: SpaceAlertRule) {
    const res = await fetch(`/api/coolify/space/ops/alerts/${encodeURIComponent(rule.uuid)}/test`, { method: "POST" });
    if (!res.ok) {
      toast.error("Could not send a test alert.");
      return;
    }
    await refresh();
    toast.success("Test alert recorded");
  }

  async function acknowledge(event: SpaceAlertEvent) {
    const res = await fetch(`/api/coolify/space/ops/alerts/events/${encodeURIComponent(event.uuid)}/acknowledge`, { method: "POST" });
    if (!res.ok) {
      toast.error("Could not acknowledge the alert.");
      return;
    }
    setEvents((current) => current.map((item) => (item.uuid === event.uuid ? { ...item, acknowledged_at: new Date().toISOString() } : item)));
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
      <section className="rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border/70 p-5">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <BellRing className="size-4" />
              Alert rules
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">Deploys, servers, backups, spend, and metrics.</p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-3.5" />
            New rule
          </Button>
        </div>

        <div className="divide-y divide-border/60">
          {rules.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-muted-foreground">No rules yet. Add one to get notified.</div>
          ) : (
            rules.map((rule) => (
              <div key={rule.uuid} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] font-medium">{rule.name}</p>
                    <Badge variant={rule.enabled ? "success" : "outline"}>{rule.enabled ? "on" : "off"}</Badge>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                    {TYPES.find((type) => type.value === rule.type)?.label ?? rule.type} · every {rule.window_minutes}m · {rule.channels?.join(", ") || "in-app"}
                    {rule.threshold !== null && rule.threshold !== undefined ? ` · ${rule.threshold}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="icon" variant="ghost" onClick={() => void test(rule)} title="Send test">
                    <Send className="size-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => void remove(rule)} title="Delete">
                    <Trash2 className="size-3.5" />
                  </Button>
                  <Switch checked={rule.enabled} onCheckedChange={() => void toggle(rule)} />
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card">
        <div className="border-b border-border/70 p-5">
          <h2 className="text-[15px] font-semibold tracking-tight">Recent alerts</h2>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">Acknowledge an alert to clear it from the live feed.</p>
        </div>
        <div className="divide-y divide-border/60">
          {events.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-muted-foreground">Nothing has fired yet.</div>
          ) : (
            events.slice(0, 12).map((event) => (
              <div key={event.uuid} className="flex items-start gap-3 p-4">
                <span
                  className={cn(
                    "mt-1 size-2 shrink-0 rounded-full",
                    event.severity === "critical" ? "bg-rose-400" : event.severity === "info" ? "bg-emerald-400" : "bg-amber-400",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium">{event.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] text-muted-foreground">{event.body}</p>
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground">{timeAgo(event.created_at)}</p>
                </div>
                {!event.acknowledged_at ? (
                  <Button size="icon" variant="ghost" onClick={() => void acknowledge(event)} title="Acknowledge">
                    <Check className="size-3.5" />
                  </Button>
                ) : (
                  <Badge variant="outline">ack</Badge>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>New alert rule</DialogTitle>
            <DialogDescription>Rules run every five minutes. Webhooks receive a JSON body.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="alert-name">Name</Label>
              <Input id="alert-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="alert-type">Type</Label>
              <select
                id="alert-type"
                className="h-9 rounded-lg border border-border bg-surface-1 px-3 text-[13px]"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                {TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="alert-window">Window (minutes)</Label>
              <Input id="alert-window" inputMode="numeric" value={form.window_minutes} onChange={(e) => setForm({ ...form, window_minutes: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="alert-target">Target type</Label>
              <select
                id="alert-target"
                className="h-9 rounded-lg border border-border bg-surface-1 px-3 text-[13px]"
                value={form.target_type}
                onChange={(e) => setForm({ ...form, target_type: e.target.value })}
              >
                <option value="">Team</option>
                <option value="application">Application</option>
                <option value="server">Server</option>
                <option value="database">Database</option>
                <option value="service">Service</option>
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="alert-uuid">Target UUID (optional)</Label>
              <Input id="alert-uuid" value={form.target_uuid} onChange={(e) => setForm({ ...form, target_uuid: e.target.value })} />
            </div>
            {form.type === "metric_threshold" ? (
              <>
                <div className="grid gap-1.5">
                  <Label htmlFor="alert-metric">Metric</Label>
                  <select
                    id="alert-metric"
                    className="h-9 rounded-lg border border-border bg-surface-1 px-3 text-[13px]"
                    value={form.metric}
                    onChange={(e) => setForm({ ...form, metric: e.target.value })}
                  >
                    <option value="cpu">CPU</option>
                    <option value="memory">Memory</option>
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="alert-threshold">Threshold</Label>
                  <Input id="alert-threshold" inputMode="decimal" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} />
                </div>
              </>
            ) : null}
            {form.type === "budget_threshold" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="alert-threshold">Percent of budget</Label>
                <Input id="alert-threshold" inputMode="decimal" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} />
              </div>
            ) : null}
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="alert-webhook">Webhook URL (optional)</Label>
              <Input id="alert-webhook" placeholder="https://hooks.slack.com/..." value={form.webhook_url} onChange={(e) => setForm({ ...form, webhook_url: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-[12.5px]">
              <input
                type="checkbox"
                checked={form.channels.includes("webhook")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    channels: e.target.checked
                      ? [...form.channels.filter((channel) => channel !== "webhook"), "webhook"]
                      : form.channels.filter((channel) => channel !== "webhook"),
                  })
                }
              />
              Send a webhook
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => void create()} disabled={saving}>
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Create rule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
