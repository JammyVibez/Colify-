"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  Cloud,
  CloudCog,
  Loader2,
  Plus,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ProviderId = "hetzner" | "digitalocean" | "vultr" | "hostinger";

type CloudToken = {
  uuid: string;
  name: string;
  provider: ProviderId;
};

type Option = {
  id: string | number;
  label: string;
  hint?: string;
};

type Provider = {
  id: ProviderId;
  label: string;
  description: string;
  tokenHint: string;
  accent: string;
};

const PROVIDERS: Provider[] = [
  {
    id: "hetzner",
    label: "Hetzner",
    description: "Fast EU and US VPS plans with strong price-performance.",
    tokenHint: "Create a Hetzner Cloud API token with read and write access.",
    accent: "from-red-500/20 to-orange-400/10",
  },
  {
    id: "digitalocean",
    label: "DigitalOcean",
    description: "Simple droplets in 12 regions with predictable pricing.",
    tokenHint: "Create a DigitalOcean personal access token with read and write scopes.",
    accent: "from-sky-500/20 to-blue-400/10",
  },
  {
    id: "vultr",
    label: "Vultr",
    description: "Global compute with high-frequency and bare-metal options.",
    tokenHint: "Create a Vultr API key with full access.",
    accent: "from-indigo-500/20 to-violet-400/10",
  },
  {
    id: "hostinger",
    label: "Hostinger",
    description: "Buy a KVM VPS and connect it in one flow.",
    tokenHint: "Create a Hostinger API token with VPS and billing access.",
    accent: "from-violet-500/20 to-fuchsia-400/10",
  },
];

function arrayFrom(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"));
  }
  if (value && typeof value === "object" && Array.isArray((value as { data?: unknown }).data)) {
    return (value as { data: Record<string, unknown>[] }).data;
  }
  return [];
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function money(value: unknown): string | undefined {
  if (typeof value === "number") return `$${value.toFixed(value % 1 === 0 ? 0 : 2)}/mo`;
  if (typeof value === "string" && value.trim()) return value;
  return undefined;
}

function normalize(provider: ProviderId, kind: "region" | "size" | "image", raw: unknown): Option[] {
  return arrayFrom(raw)
    .map((item): Option | null => {
      if (provider === "hetzner") {
        if (kind === "region") {
          const id = text(item.name || item.id);
          return id ? { id, label: `${text(item.name)} — ${text(item.description || item.city)}` } : null;
        }
        if (kind === "size") {
          const id = text(item.name || item.id);
          const price = money((item.prices as Record<string, unknown> | undefined)?.monthly ?? item.price_monthly);
          return id
            ? {
                id,
                label: `${text(item.name)} — ${text(item.cores)} vCPU / ${text(item.memory)} GB`,
                hint: price,
              }
            : null;
        }
        const id = item.id;
        return id !== undefined && id !== null
          ? { id: id as string | number, label: text(item.description || item.name), hint: text(item.os_flavor) }
          : null;
      }

      if (provider === "digitalocean") {
        if (kind === "region") {
          const id = text(item.slug || item.id);
          return id ? { id, label: `${text(item.name)} — ${text(item.slug)}` } : null;
        }
        if (kind === "size") {
          const id = text(item.slug || item.id);
          return id
            ? {
                id,
                label: `${text(item.slug)} — ${text(item.memory)} MB / ${text(item.vcpus)} vCPU`,
                hint: money(item.price_monthly),
              }
            : null;
        }
        const id = text(item.slug || item.id);
        return id
          ? { id, label: `${text(item.distribution || item.name)} ${text(item.slug)}`.trim(), hint: text(item.name) }
          : null;
      }

      if (provider === "vultr") {
        if (kind === "region") {
          const id = text(item.id);
          return id ? { id, label: `${text(item.city || item.name || id)} — ${text(item.country)}`.trim() } : null;
        }
        if (kind === "size") {
          const id = text(item.id);
          return id
            ? {
                id,
                label: `${text(item.id)} — ${text(item.vcpu_count)} vCPU / ${text(item.ram)} MB`,
                hint: money(item.monthly_cost),
              }
            : null;
        }
        const id = item.id;
        return id !== undefined && id !== null
          ? { id: id as string | number, label: text(item.name) }
          : null;
      }

      if (kind === "region") {
        const id = item.id;
        return id !== undefined && id !== null
          ? { id: id as string | number, label: text(item.name || item.city || id) }
          : null;
      }
      if (kind === "size") {
        const id = item.id;
        const price = money(item.price ?? item.price_monthly);
        return id !== undefined && id !== null
          ? { id: id as string | number, label: text(item.name || id), hint: price }
          : null;
      }
      const id = item.id;
      return id !== undefined && id !== null
        ? { id: id as string | number, label: text(item.name || id) }
        : null;
    })
    .filter((option): option is Option => Boolean(option));
}

function pickDefault(options: Option[], needle: string): string {
  if (options.length === 0) return "";
  const match = options.find((option) => option.label.toLowerCase().includes(needle));
  return String((match ?? options[0]).id);
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const body = await res.text();
  try {
    return body ? (JSON.parse(body) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function apiMessage(body: Record<string, unknown>, fallback: string): string {
  if (typeof body.message === "string" && body.message.trim()) return body.message;
  if (typeof body.error === "string" && body.error.trim()) return body.error;
  const errors = body.errors as Record<string, unknown> | undefined;
  const first = errors ? Object.values(errors)[0] : null;
  if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  return fallback;
}

export function AddCloudServerDialog() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [provider, setProvider] = React.useState<ProviderId>("hetzner");
  const [tokens, setTokens] = React.useState<CloudToken[]>([]);
  const [tokenUuid, setTokenUuid] = React.useState("");
  const [tokenValue, setTokenValue] = React.useState("");
  const [tokenName, setTokenName] = React.useState("");
  const [savingToken, setSavingToken] = React.useState(false);
  const [name, setName] = React.useState("");
  const [region, setRegion] = React.useState("");
  const [size, setSize] = React.useState("");
  const [image, setImage] = React.useState("");
  const [regions, setRegions] = React.useState<Option[]>([]);
  const [sizes, setSizes] = React.useState<Option[]>([]);
  const [images, setImages] = React.useState<Option[]>([]);
  const [loadingOptions, setLoadingOptions] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const providerInfo = PROVIDERS.find((item) => item.id === provider) ?? PROVIDERS[0];
  const providerTokens = tokens.filter((token) => token.provider === provider);
  const hasToken = Boolean(tokenUuid);

  const loadTokens = React.useCallback(async () => {
    try {
      const res = await fetch("/api/coolify/cloud-tokens", { cache: "no-store" });
      const body = await readJson(res);
      if (!res.ok) return;
      const list = Array.isArray(body) ? body : arrayFrom(body);
      setTokens(
        list
          .map((item) => ({
            uuid: text(item.uuid),
            name: text(item.name),
            provider: text(item.provider) as ProviderId,
          }))
          .filter((item) => item.uuid && PROVIDERS.some((p) => p.id === item.provider)),
      );
    } catch {
      // The token form stays available when the list cannot be read.
    }
  }, []);

  React.useEffect(() => {
    if (open) void loadTokens();
  }, [open, loadTokens]);

  React.useEffect(() => {
    setTokenUuid((current) =>
      providerTokens.some((token) => token.uuid === current) ? current : providerTokens[0]?.uuid ?? "",
    );
    setTokenValue("");
    setTokenName("");
    setRegion("");
    setSize("");
    setImage("");
    setRegions([]);
    setSizes([]);
    setImages([]);
    setError(null);
    setName(`space-${provider}-${Math.random().toString(36).slice(2, 6)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, tokens.length]);

  const loadOptions = React.useCallback(
    async (selectedRegion = region) => {
      if (!tokenUuid) return;
      setLoadingOptions(true);
      setError(null);
      try {
        const q = `?cloud_provider_token_uuid=${encodeURIComponent(tokenUuid)}`;
        const endpoints =
          provider === "hetzner"
            ? {
                regions: `/api/coolify/hetzner/locations${q}`,
                sizes: `/api/coolify/hetzner/server-types${q}${selectedRegion ? `&location=${encodeURIComponent(selectedRegion)}` : ""}`,
                images: `/api/coolify/hetzner/images${q}`,
              }
            : provider === "digitalocean"
              ? {
                  regions: `/api/coolify/digitalocean/regions${q}`,
                  sizes: `/api/coolify/digitalocean/sizes${q}`,
                  images: `/api/coolify/digitalocean/images${q}`,
                }
              : provider === "vultr"
                ? {
                    regions: `/api/coolify/vultr/regions${q}`,
                    sizes: `/api/coolify/vultr/plans${q}`,
                    images: `/api/coolify/vultr/os${q}`,
                  }
                : {
                    regions: `/api/coolify/hostinger/data-centers${q}`,
                    sizes: `/api/coolify/hostinger/catalog${q}`,
                    images: `/api/coolify/hostinger/templates${q}`,
                  };

        const responses = await Promise.all(
          [endpoints.regions, endpoints.sizes, endpoints.images].map((url) =>
            fetch(url, { cache: "no-store" }).then(async (res) => ({ res, body: await readJson(res) })),
          ),
        );
        const failed = responses.find(({ res }) => !res.ok);
        if (failed) throw new Error(apiMessage(failed.body, "Could not load provider options."));

        const nextRegions = normalize(provider, "region", responses[0].body);
        const nextSizes = normalize(provider, "size", responses[1].body);
        const nextImages = normalize(provider, "image", responses[2].body);
        setRegions(nextRegions);
        setSizes(nextSizes);
        setImages(nextImages);
        setRegion((current) => current || pickDefault(nextRegions, ""));
        setSize((current) => current || pickDefault(nextSizes, ""));
        setImage((current) => current || pickDefault(nextImages, "ubuntu"));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load provider options.");
      } finally {
        setLoadingOptions(false);
      }
    },
    [provider, region, tokenUuid],
  );

  React.useEffect(() => {
    if (open && tokenUuid) void loadOptions(region);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tokenUuid]);

  const saveToken = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingToken || !tokenValue.trim()) return;
    setSavingToken(true);
    setError(null);
    try {
      const res = await fetch("/api/coolify/cloud-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          token: tokenValue.trim(),
          name: tokenName.trim() || `${providerInfo.label} token`,
        }),
      });
      const body = await readJson(res);
      if (!res.ok || !body.uuid) throw new Error(apiMessage(body, "Could not save the provider token."));
      setTokenValue("");
      await loadTokens();
      setTokenUuid(String(body.uuid));
      toast.success(`${providerInfo.label} connected`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the provider token.");
    } finally {
      setSavingToken(false);
    }
  };

  const createServer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (creating || !tokenUuid || !region || !size || !image) return;
    setCreating(true);
    setError(null);
    try {
      const keyRes = await fetch("/api/coolify/space/servers/ssh-key", { method: "POST" });
      const keyBody = await readJson(keyRes);
      if (!keyRes.ok || !keyBody.uuid) {
        throw new Error(apiMessage(keyBody, "Could not prepare the SSH key for the new server."));
      }

      const payload: Record<string, unknown> = {
        cloud_provider_token_uuid: tokenUuid,
        name: name.trim(),
        private_key_uuid: keyBody.uuid,
        instant_validate: true,
      };

      if (provider === "hetzner") {
        payload.location = region;
        payload.server_type = size;
        payload.image = Number(image);
      } else if (provider === "digitalocean") {
        payload.region = region;
        payload.size = size;
        payload.image = image;
      } else if (provider === "vultr") {
        payload.region = region;
        payload.plan = size;
        payload.os_id = Number(image);
      } else {
        payload.data_center_id = Number(region);
        payload.item_id = size;
        payload.template_id = Number(image);
      }

      const res = await fetch(`/api/coolify/servers/${provider}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await readJson(res);
      if (!res.ok || !body.uuid) throw new Error(apiMessage(body, `Could not create the ${providerInfo.label} server.`));

      toast.success("Server provisioning started", {
        description: `${name} is being created. Space installs Docker and the proxy when it is ready.`,
      });
      setOpen(false);
      router.refresh();
      if (typeof body.uuid === "string") router.push(`/servers/${body.uuid}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the server.");
    } finally {
      setCreating(false);
    }
  };

  const canCreate = Boolean(tokenUuid && region && size && image && name.trim());

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-3.5" />
          Add server
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-cosmic text-white">
              <CloudCog className="size-4" />
            </span>
            Add a cloud server
          </DialogTitle>
          <DialogDescription>
            Connect a provider token once. Space creates the server, installs Docker, and starts the proxy.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-2">
          {PROVIDERS.map((item) => {
            const active = provider === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setProvider(item.id)}
                className={cn(
                  "relative overflow-hidden rounded-xl border p-3.5 text-left transition-all",
                  active
                    ? "border-primary/50 bg-primary/[0.08]"
                    : "border-border bg-surface-1 hover:border-foreground/20 hover:bg-surface-2",
                )}
              >
                <div className={cn("pointer-events-none absolute -right-8 -top-8 size-24 rounded-full bg-gradient-to-br blur-2xl", item.accent)} />
                <div className="relative flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-card">
                    <Cloud className="size-4" />
                  </span>
                  <span className="text-[13px] font-semibold">{item.label}</span>
                  {active && <Check className="ml-auto size-4" />}
                </div>
                <p className="relative mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">{item.description}</p>
              </button>
            );
          })}
        </div>

        {!hasToken ? (
          <form onSubmit={saveToken} className="space-y-3 rounded-xl border border-border bg-surface-1 p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-muted-foreground" />
              <p className="text-[13px] font-medium">Connect {providerInfo.label}</p>
              <Badge variant="outline" className="ml-auto">
                Encrypted
              </Badge>
            </div>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">{providerInfo.tokenHint}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cloud-token">API token</Label>
                <Input
                  id="cloud-token"
                  type="password"
                  value={tokenValue}
                  onChange={(e) => setTokenValue(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono text-[12px]"
                  disabled={savingToken}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cloud-token-name">Label</Label>
                <Input
                  id="cloud-token-name"
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                  placeholder={`${providerInfo.label} production`}
                  disabled={savingToken}
                />
              </div>
            </div>
            <Button type="submit" size="sm" disabled={savingToken || tokenValue.trim().length < 8}>
              {savingToken ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
              Connect provider
            </Button>
          </form>
        ) : (
          <form onSubmit={createServer} className="space-y-4">
            {providerTokens.length > 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="cloud-token-existing">Provider token</Label>
                <div className="relative">
                  <select
                    id="cloud-token-existing"
                    value={tokenUuid}
                    onChange={(e) => setTokenUuid(e.target.value)}
                    className="h-10 w-full appearance-none rounded-xl border border-input bg-surface-1 pl-3.5 pr-9 text-sm outline-none focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-ring/25"
                  >
                    {providerTokens.map((token) => (
                      <option key={token.uuid} value={token.uuid}>
                        {token.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cloud-server-name">Server name</Label>
                <Input
                  id="cloud-server-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="font-mono text-[12px]"
                  disabled={creating}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cloud-region">
                  {provider === "hetzner" ? "Location" : provider === "hostinger" ? "Data center" : "Region"}
                </Label>
                <div className="relative">
                  <select
                    id="cloud-region"
                    value={region}
                    onChange={(e) => {
                      setRegion(e.target.value);
                      if (provider === "hetzner") void loadOptions(e.target.value);
                    }}
                    className="h-10 w-full appearance-none rounded-xl border border-input bg-surface-1 pl-3.5 pr-9 text-sm outline-none focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-ring/25 disabled:opacity-50"
                    disabled={loadingOptions || creating}
                  >
                    {regions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cloud-size">{provider === "hostinger" ? "Plan" : "Server size"}</Label>
                <div className="relative">
                  <select
                    id="cloud-size"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    className="h-10 w-full appearance-none rounded-xl border border-input bg-surface-1 pl-3.5 pr-9 text-sm outline-none focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-ring/25 disabled:opacity-50"
                    disabled={loadingOptions || creating}
                  >
                    {sizes.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                        {option.hint ? ` · ${option.hint}` : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cloud-image">{provider === "hostinger" ? "Template" : "Operating system"}</Label>
                <div className="relative">
                  <select
                    id="cloud-image"
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    className="h-10 w-full appearance-none rounded-xl border border-input bg-surface-1 pl-3.5 pr-9 text-sm outline-none focus-visible:border-primary/60 focus-visible:ring-4 focus-visible:ring-ring/25 disabled:opacity-50"
                    disabled={loadingOptions || creating}
                  >
                    {images.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            </div>

            {loadingOptions && (
              <p className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                Loading {providerInfo.label} locations and plans...
              </p>
            )}

            <div className="flex items-start gap-2 rounded-xl border border-border bg-surface-1 px-3 py-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
              <Sparkles className="mt-0.5 size-3.5 shrink-0" />
              Space installs Docker, configures the proxy, and validates the server. Provisioning can take a minute.
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={creating}>
                Cancel
              </Button>
              <Button type="submit" disabled={!canCreate || creating || loadingOptions}>
                {creating ? <Loader2 className="size-4 animate-spin" /> : <Server className="size-4" />}
                Create server
              </Button>
            </DialogFooter>
          </form>
        )}

        {error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] text-foreground">
            {error}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
