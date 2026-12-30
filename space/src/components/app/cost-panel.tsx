"use client";

import * as React from "react";
import { ArrowUpRight, DollarSign, Loader2, Pencil, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CostPayload } from "@/lib/types";
import { cn } from "@/lib/utils";

function money(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function CostPanel({ initial, canEdit = false }: { initial: CostPayload | null; canEdit?: boolean }) {
  const [cost, setCost] = React.useState(initial);
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [budget, setBudget] = React.useState(((initial?.budget.monthly_budget_cents ?? 0) / 100).toFixed(0));
  const [cap, setCap] = React.useState(initial?.budget.spend_cap_cents ? (initial.budget.spend_cap_cents / 100).toFixed(0) : "");
  const [alert, setAlert] = React.useState(String(initial?.budget.alert_percent ?? 80));

  if (!cost) {
    return null;
  }

  const used = Math.min(100, Math.max(0, cost.budget.used_percent));
  const overBudget = cost.budget.used_percent >= cost.budget.alert_percent;

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/coolify/space/ops/budget", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthly_budget_cents: Math.max(0, Math.round(Number(budget || "0") * 100)),
          spend_cap_cents: cap.trim() === "" ? null : Math.max(0, Math.round(Number(cap) * 100)),
          alert_percent: Math.min(100, Math.max(1, Number(alert || "80"))),
        }),
      });
      const body = (await res.json()) as CostPayload & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.error || body.message || "Could not save the budget.");
      setCost(body);
      setOpen(false);
      toast.success("Budget updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the budget.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
              <DollarSign className="size-3.5" />
            </span>
            <h2 className="text-[15px] font-semibold tracking-tight">Cost and budget</h2>
            {cost.budget.cap_reached ? <Badge variant="warning">Spend cap reached</Badge> : null}
          </div>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            Line-item estimate for this month. No surprise platform fees.
          </p>
        </div>
        {canEdit ? (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Pencil className="size-3.5" />
            Set budget
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 p-5 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface-1 p-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">This month</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{money(cost.subtotal_cents)}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Current run rate</p>
        </div>
        <div className="rounded-xl border border-border bg-surface-1 p-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">Forecast</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{money(cost.forecast_cents)}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">End of month at this pace</p>
        </div>
        <div className="rounded-xl border border-border bg-surface-1 p-4">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">Budget left</p>
          <p className={cn("mt-1.5 text-2xl font-semibold tabular-nums", overBudget && "text-amber-400")}>
            {money(cost.budget.remaining_cents)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">of {money(cost.budget.monthly_budget_cents)}</p>
        </div>
      </div>

      <div className="px-5 pb-5">
        <div className="flex items-center justify-between text-[11.5px]">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <ShieldCheck className="size-3.5" />
            {cost.budget.spend_cap_cents ? `Hard cap ${money(cost.budget.spend_cap_cents)}` : "No hard cap"}
          </span>
          <span className={cn("font-mono", overBudget ? "text-amber-400" : "text-muted-foreground")}>
            {cost.budget.used_percent.toFixed(1)}%
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div
            className={cn("h-full rounded-full transition-[width] duration-700", overBudget ? "bg-amber-400" : "bg-foreground")}
            style={{ width: `${used}%` }}
          />
        </div>
      </div>

      <div className="border-t border-border/70">
        {cost.line_items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-4 border-b border-border/50 px-5 py-3 last:border-0">
            <div>
              <p className="text-[12.5px] font-medium">{item.label}</p>
              <p className="text-[11px] text-muted-foreground">
                {item.quantity} × {money(item.unit_cents)}
              </p>
            </div>
            <p className="font-mono text-[12px] tabular-nums">{money(item.total_cents)}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 bg-surface-1/50 px-5 py-3">
        <Sparkles className="size-3.5 text-muted-foreground" />
        {cost.suggestions.map((suggestion) => (
          <span key={suggestion} className="text-[11.5px] text-muted-foreground">
            {suggestion}
          </span>
        ))}
        <a
          href="/billing"
          className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-medium text-foreground hover:underline"
        >
          Manage plan
          <ArrowUpRight className="size-3" />
        </a>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set a budget</DialogTitle>
            <DialogDescription>
              The cap stops new Space deploys when the estimate reaches it. You can raise it at any time.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="budget">Monthly budget (USD)</Label>
              <Input id="budget" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cap">Hard spend cap (USD, optional)</Label>
              <Input id="cap" inputMode="decimal" placeholder="No cap" value={cap} onChange={(e) => setCap(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="alert">Alert at percent</Label>
              <Input id="alert" inputMode="numeric" value={alert} onChange={(e) => setAlert(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Save budget
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
