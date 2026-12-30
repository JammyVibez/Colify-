"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Globe2,
  Loader2,
  MinusCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { ApplicationDomains, DomainRow } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyField } from "./copy-field";

type Props = {
  applicationUuid: string;
};

const statusMeta: Record<
  string,
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  live: { label: "Live", variant: "success" },
  pending: { label: "Pending DNS", variant: "warning" },
  action_required: { label: "Action required", variant: "danger" },
  warning: { label: "Warning", variant: "warning" },
  error: { label: "Unreachable", variant: "danger" },
  unchecked: { label: "Not checked", variant: "outline" },
};

function StatusIcon({ status }: { status: string }) {
  if (status === "live") return <CheckCircle2 className="size-4 text-emerald-400" />;
  if (status === "pending" || status === "unchecked")
    return <Clock3 className="size-4 text-amber-400" />;
  if (status === "warning") return <AlertTriangle className="size-4 text-amber-400" />;
  if (status === "error") return <XCircle className="size-4 text-rose-400" />;
  return <AlertTriangle className="size-4 text-rose-400" />;
}

function cleanDomain(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

export function DomainsTab({ applicationUuid }: Props) {
  const router = useRouter();
  const [data, setData] = React.useState<ApplicationDomains | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [addOpen, setAddOpen] = React.useState(false);
  const [newDomain, setNewDomain] = React.useState("");
  const [addError, setAddError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/coolify/space/applications/${encodeURIComponent(applicationUuid)}/domains`,
        { cache: "no-store" },
      );
      const body = (await res.json()) as ApplicationDomains & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not load domains.");
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load domains.");
    } finally {
      setLoading(false);
    }
  }, [applicationUuid]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const verify = async (domain?: string) => {
    if (busy) return;
    setBusy(domain || "all");
    try {
      const res = await fetch(
        `/api/coolify/space/applications/${encodeURIComponent(applicationUuid)}/domains/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(domain ? { domain } : {}),
        },
      );
      const body = (await res.json()) as ApplicationDomains & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not verify the domain.");
      setData(body);
      toast.success(domain ? "Domain checked" : "Domains checked", {
        description: "DNS and HTTPS are up to date.",
      });
      router.refresh();
    } catch (err) {
      toast.error("Check failed", { description: err instanceof Error ? err.message : "Try again." });
    } finally {
      setBusy(null);
    }
  };

  const saveDomains = async (next: string[], successTitle: string) => {
    setBusy("save");
    try {
      const res = await fetch(`/api/coolify/applications/${encodeURIComponent(applicationUuid)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domains: next.join(",") }),
      });
      const body = (await res.json()) as { message?: string; error?: string; conflicts?: unknown };
      if (!res.ok) {
        throw new Error(
          body.message ||
            body.error ||
            (body.conflicts
              ? "That domain is already used by another resource."
              : "Could not save domains."),
        );
      }
      toast.success(successTitle);
      setAddOpen(false);
      setNewDomain("");
      setAddError(null);
      await load();
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save domains.";
      if (addOpen) setAddError(message);
      toast.error("Domain update failed", { description: message });
    } finally {
      setBusy(null);
    }
  };

  const addDomain = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = cleanDomain(newDomain);
    if (!cleaned) {
      setAddError("Enter a domain, for example app.example.com.");
      return;
    }
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleaned) && !cleaned.endsWith(".sslip.io")) {
      setAddError("Enter a valid hostname without a path.");
      return;
    }
    const existing = (data?.domains ?? []).map((domain) => domain.url || domain.domain);
    if (existing.some((value) => cleanDomain(value) === cleaned)) {
      setAddError("This domain is already attached.");
      return;
    }
    setAddError(null);
    await saveDomains([...existing, `https://${cleaned}`], `${cleaned} added`);
  };

  const removeDomain = async (row: DomainRow) => {
    const next = (data?.domains ?? [])
      .filter((domain) => domain.host !== row.host)
      .map((domain) => domain.url || domain.domain);
    await saveDomains(next, `${row.host} removed`);
  };

  const makePrimary = async (row: DomainRow) => {
    const all = data?.domains ?? [];
    const current = all.find((domain) => domain.host === row.host);
    if (!current) return;
    const next = [current, ...all.filter((domain) => domain.host !== row.host)].map(
      (domain) => domain.url || domain.domain,
    );
    await saveDomains(next, `${row.host} is now primary`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-16">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 size-4 text-rose-400" />
          <div>
            <p className="text-sm font-medium">Domains could not load</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {error || "Try again in a moment."}
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => void load()}>
              <RefreshCw className="size-3.5" />
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const summary = data.summary;
  const isCompose = data.application.is_compose;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 p-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-1">
                <Globe2 className="size-4" />
              </span>
              <h3 className="text-[15px] font-semibold tracking-tight">Domains</h3>
            </div>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
              Point your DNS at the Space server, then verify. The proxy issues a certificate
              automatically after the first request.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void verify()} disabled={busy !== null}>
              {busy === "all" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
              Check all
            </Button>
            <Button size="sm" onClick={() => setAddOpen(true)} disabled={busy !== null || isCompose}>
              <Plus className="size-3.5" />
              Add domain
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border/60 border-b border-border/70 sm:grid-cols-4">
          {[
            ["Domains", summary.total],
            ["Live", summary.live],
            ["Pending", summary.pending],
            ["Action", summary.action_required],
          ].map(([label, value]) => (
            <div key={label} className="px-5 py-3.5">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
                {label}
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        {isCompose ? (
          <div className="m-5 rounded-xl border border-border bg-surface-1 p-4 text-[13px] text-muted-foreground">
            Compose applications manage domains per service in the compose file. Use the service
            domain settings instead of adding a domain here.
          </div>
        ) : data.domains.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Globe2 className="size-6 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium">No domain attached</p>
            <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">
              Add a domain to give this application a stable public address.
            </p>
            <Button size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
              <Plus className="size-3.5" />
              Add domain
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {data.domains.map((row) => (
              <DomainCard
                key={row.host || row.domain}
                row={row}
                busy={busy}
                onVerify={() => void verify(row.host || row.domain)}
                onRemove={() => void removeDomain(row)}
                onPrimary={() => void makePrimary(row)}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="mb-1 flex size-10 items-center justify-center rounded-xl border border-border bg-surface-2">
              <Globe2 className="size-4.5" />
            </div>
            <DialogTitle>Add a domain</DialogTitle>
            <DialogDescription>
              Enter the hostname you own. After saving, create the DNS record shown on the domain
              card and run a check.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addDomain} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="domain-name">Domain</Label>
              <Input
                id="domain-name"
                value={newDomain}
                onChange={(event) => setNewDomain(event.target.value)}
                placeholder="app.example.com"
                autoFocus
                disabled={busy === "save"}
              />
            </div>
            {addError && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[13px] text-rose-300">
                {addError}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setAddOpen(false)}
                disabled={busy === "save"}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy === "save"}>
                {busy === "save" ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Add domain
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DomainCard({
  row,
  busy,
  onVerify,
  onRemove,
  onPrimary,
}: {
  row: DomainRow;
  busy: string | null;
  onVerify: () => void;
  onRemove: () => void;
  onPrimary: () => void;
}) {
  const meta = statusMeta[row.overall] ?? statusMeta.unchecked;

  return (
    <div className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusIcon status={row.overall} />
            <a
              href={row.url || undefined}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-w-0 items-center gap-1.5 text-[14px] font-semibold tracking-tight hover:underline"
            >
              <span className="break-all">{row.host || row.domain}</span>
              <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" />
            </a>
            {row.is_primary && (
              <Badge variant="primary" className="gap-1">
                <Star className="size-3" />
                Primary
              </Badge>
            )}
            <Badge variant={meta.variant}>{meta.label}</Badge>
            <Badge variant="outline" className="font-mono text-[10px] uppercase">
              {row.kind}
            </Badge>
          </div>
          <p className="mt-1.5 text-[12.5px] text-muted-foreground">{row.dns.message}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onVerify} disabled={busy !== null}>
            {busy === row.host || busy === row.domain ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            Check
          </Button>
          {!row.is_primary && (
            <Button variant="ghost" size="sm" onClick={onPrimary} disabled={busy !== null}>
              <Star className="size-3.5" />
              Make primary
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onRemove}
            disabled={busy !== null}
            className="text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <Trash2 className="size-3.5" />
            Remove
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface-1 px-3.5 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
            DNS
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium capitalize">
            <ShieldCheck
              className={cn(
                "size-3.5",
                row.dns.status === "valid" || row.dns.status === "managed"
                  ? "text-emerald-400"
                  : "text-amber-400",
              )}
            />
            {row.dns.status === "managed" ? "Space managed" : row.dns.status}
          </p>
          <p className="mt-1 break-all font-mono text-[10.5px] text-muted-foreground">
            {row.dns.expected_ip ? `Expected ${row.dns.expected_ip}` : "No expected IP"}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface-1 px-3.5 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
            HTTPS
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] font-medium">
            {row.http.https ? (
              <CheckCircle2 className="size-3.5 text-emerald-400" />
            ) : (
              <MinusCircle className="size-3.5 text-amber-400" />
            )}
            {row.http.https ? "Certificate active" : "Not active"}
          </p>
          <p className="mt-1 font-mono text-[10.5px] text-muted-foreground">
            {row.http.status_code ? `HTTP ${row.http.status_code}` : "No response"}
            {row.http.response_ms !== null ? ` · ${row.http.response_ms} ms` : ""}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-surface-1 px-3.5 py-3">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
            Resolved
          </p>
          <p className="mt-1.5 break-all font-mono text-[11px]">
            {row.dns.resolved_ips.length > 0 ? row.dns.resolved_ips.join(", ") : "No A/AAAA record"}
          </p>
          {row.dns.cname && (
            <p className="mt-1 break-all font-mono text-[10.5px] text-muted-foreground">
              CNAME {row.dns.cname}
            </p>
          )}
        </div>
      </div>

      {row.records.length > 0 && (
        <div className="mt-3 rounded-xl border border-dashed border-border bg-surface-1/60 p-3.5">
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
            DNS records to create
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {row.records.map((record) => (
              <div key={`${record.type}-${record.name}`} className="min-w-0">
                <div className="mb-1 flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[9.5px]">
                    {record.type}
                  </Badge>
                  <span className="break-all font-mono text-[10.5px] text-muted-foreground">
                    {record.name}
                  </span>
                </div>
                <CopyField value={record.value} />
                <p className="mt-1 text-[11px] text-muted-foreground">{record.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {row.http.error && (
        <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12px] text-rose-200">
          {row.http.error}
        </p>
      )}
    </div>
  );
}
