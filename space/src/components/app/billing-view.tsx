"use client";

import * as React from "react";
import { Check, CreditCard } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorNotice } from "@/components/app/error-notice";
import { cn } from "@/lib/utils";
import type { PlanPayload } from "@/lib/types";

type Props = {
  data: PlanPayload | null;
  error: string | null;
};

function usageLabel(used: number, limit: number | null) {
  return limit === null ? `${used} · Unlimited` : `${used} of ${limit}`;
}

function Meter({ used, limit }: { used: number; limit: number | null }) {
  if (limit === null || limit === 0) {
    return <div className="mt-2 h-1.5 w-full rounded-full bg-surface-3" />;
  }
  const pct = Math.min(100, Math.round((used / limit) * 100));
  return (
    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
      <div
        className={cn("h-full rounded-full", pct >= 100 ? "bg-destructive" : "bg-foreground")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function BillingView({ data, error }: Props) {
  if (!data) {
    return <ErrorNotice message={error || "Could not load your plan."} />;
  }

  const current = data.plans.find((p) => p.id === data.plan);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                <CreditCard className="size-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">Current plan</h2>
                <p className="text-[12px] text-muted-foreground">Usage on your account</p>
              </div>
              <Badge variant="primary" className="ml-auto capitalize">
                {current?.label || data.plan}
              </Badge>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface-1 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[12.5px] font-medium">Applications</p>
                  <p className="font-mono text-[11.5px] text-muted-foreground">
                    {usageLabel(data.usage.applications, data.limits.applications)}
                  </p>
                </div>
                <Meter used={data.usage.applications} limit={data.limits.applications} />
                <p className="mt-2 text-[11.5px] text-muted-foreground">
                  {data.limits.applications !== null && data.usage.applications >= data.limits.applications
                    ? "Limit reached. Contact support to raise your plan."
                    : "Deploy apps from Git, Dockerfile, or an image."}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-1 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[12.5px] font-medium">Projects</p>
                  <p className="font-mono text-[11.5px] text-muted-foreground">
                    {usageLabel(data.usage.projects, data.limits.projects)}
                  </p>
                </div>
                <Meter used={data.usage.projects} limit={data.limits.projects} />
                <p className="mt-2 text-[11.5px] text-muted-foreground">
                  Group apps and environments in projects.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex h-full flex-col justify-center p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Plan changes
            </p>
            <h2 className="mt-2 text-[17px] font-semibold tracking-tight">
              Plans are managed by the Space team
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              {data.is_admin
                ? "You are a Space admin. Change any customer plan on the Admin page."
                : "Contact Space support to move to another plan. Your current apps and projects stay online."}
            </p>
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="text-[15px] font-semibold tracking-tight">Plans</h2>
        <p className="mt-0.5 text-[12.5px] text-muted-foreground">
          Free to start. Contact support when your apps grow.
        </p>
        <div className="mt-4 grid items-stretch gap-4 lg:grid-cols-3">
          {data.plans.map((plan) => {
            const active = plan.id === data.plan;
            const featured = plan.id === "pro";
            const price = plan.price === null ? "Custom" : `$${plan.price}`;
            return (
              <div
                key={plan.id}
                className={cn(
                  "relative flex h-full flex-col rounded-2xl border p-6",
                  active
                    ? "border-foreground/40 bg-card shadow-[0_24px_60px_-32px_rgba(0,0,0,0.55)]"
                    : "border-border bg-card",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold tracking-tight">{plan.label}</h3>
                  {active ? (
                    <Badge variant="primary">Current</Badge>
                  ) : featured ? (
                    <Badge variant="outline">Most popular</Badge>
                  ) : null}
                </div>
                <div className="mt-4 flex items-end gap-1.5">
                  <span className="text-4xl font-semibold tracking-tight">{price}</span>
                  {plan.price !== null && (
                    <span className="pb-1 text-[12.5px] text-muted-foreground">
                      {plan.price === 0 ? "forever" : `per ${plan.period}`}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                <ul className="mt-6 flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-[13.5px]">
                      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-cosmic text-white">
                        <Check className="size-2.5" />
                      </span>
                      <span className="text-foreground/85">{feature}</span>
                    </li>
                  ))}
                </ul>

                <p className="mt-7 rounded-xl border border-border bg-surface-1 px-3.5 py-2.5 text-center text-[12.5px] font-medium text-muted-foreground">
                  {active ? "Current plan" : "Contact support to switch"}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
