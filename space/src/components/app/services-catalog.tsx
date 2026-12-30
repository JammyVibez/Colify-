"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Boxes, Loader2, Search, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import type { Project, Server, Service, ServiceTemplate, ServiceTemplateCatalog } from "@/lib/types";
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
import { ResourceStatusBadge } from "./status-badge";
import { EmptyState } from "./empty-state";
import { cn, humanize } from "@/lib/utils";

function TemplateLogo({ template, className }: { template: ServiceTemplate; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-1",
        className,
      )}
    >
      <Boxes className="size-5 text-muted-foreground/50" />
      {template.logo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={template.logo_url}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full bg-surface-1 object-contain p-2"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
    </span>
  );
}

const CATEGORY_LABELS: Record<string, string> = {
  ai: "AI",
  api: "API",
  ci: "CI",
  cms: "CMS",
  lms: "LMS",
  mcp: "MCP",
  rss: "RSS",
  vpn: "VPN",
};

function categoryLabel(id: string): string {
  return CATEGORY_LABELS[id.toLowerCase()] ?? humanize(id);
}

export function ServicesCatalog({
  services,
  catalog,
  projects,
  servers,
}: {
  services: Service[];
  catalog: ServiceTemplateCatalog | null;
  projects: Project[];
  servers: Server[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [items, setItems] = React.useState<ServiceTemplate[]>(catalog?.data ?? []);
  const [categories, setCategories] = React.useState(catalog?.categories ?? []);
  const [total, setTotal] = React.useState(catalog?.total ?? 0);
  const [loading, setLoading] = React.useState(false);
  const [selected, setSelected] = React.useState<ServiceTemplate | null>(null);
  const [name, setName] = React.useState("");
  const [projectUuid, setProjectUuid] = React.useState(projects[0]?.uuid ?? "");
  const [serverUuid, setServerUuid] = React.useState(servers[0]?.uuid ?? "");
  const [deploying, setDeploying] = React.useState(false);
  const request = React.useRef(0);

  const environments = projects.find((project) => project.uuid === projectUuid)?.environments ?? [];

  const visibleCategories = React.useMemo(
    () =>
      [...categories]
        .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
        .slice(0, 12),
    [categories],
  );

  React.useEffect(() => {
    const handle = window.setTimeout(async () => {
      const id = ++request.current;
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (category !== "all") params.set("category", category);
        const res = await fetch(`/api/coolify/services/templates?${params.toString()}`, { cache: "no-store" });
        const data = (await res.json()) as ServiceTemplateCatalog;
        if (id !== request.current) return;
        setItems(Array.isArray(data.data) ? data.data : []);
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setTotal(typeof data.total === "number" ? data.total : 0);
      } catch {
        if (id === request.current) setItems([]);
      } finally {
        if (id === request.current) setLoading(false);
      }
    }, 220);

    return () => window.clearTimeout(handle);
  }, [query, category]);

  const openTemplate = (template: ServiceTemplate) => {
    setSelected(template);
    setName(template.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, ""));
  };

  const deploy = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || deploying) return;
    if (!projectUuid) {
      toast.error("Create a project first", { description: "A service needs a project and environment." });
      return;
    }
    setDeploying(true);
    try {
      const res = await fetch("/api/coolify/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: selected.id,
          name: name || undefined,
          project_uuid: projectUuid,
          environment_name: environments[0]?.name ?? "production",
          server_uuid: serverUuid || undefined,
          instant_deploy: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { uuid?: string; message?: string; error?: string };
      if (!res.ok || !data.uuid) throw new Error(data.message || data.error || "Could not create the service.");
      toast.success(`${selected.name} is deploying`, {
        description: "The service appears in your workspace in a moment.",
      });
      setSelected(null);
      router.push(`/services/${data.uuid}`);
      router.refresh();
    } catch (error) {
      toast.error("Deploy failed", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setDeploying(false);
    }
  };

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold tracking-tight">Installed services</h2>
          <Badge variant="outline">{services.length}</Badge>
        </div>
        {services.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="No services yet"
            description="Deploy Postgres, Redis, Supabase, n8n, and 370+ other templates in one click."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {services.map((service) => (
              <Link
                key={service.uuid}
                href={`/services/${service.uuid}`}
                className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-border/80 hover:bg-surface-1"
              >
                <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface-1">
                  <Boxes className="size-4 text-muted-foreground" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{service.name}</p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {humanize((service.service_type as string) || service.type || "service")}
                  </p>
                </div>
                <ResourceStatusBadge status={service.status} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">Template catalog</h2>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              {total} production-ready stacks. One click, real infrastructure.
            </p>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search templates"
              className="h-9 pl-9 pr-8 text-[12.5px]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {[{ id: "all", count: total }, ...visibleCategories].map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setCategory(entry.id)}
              className={cn(
                "rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors",
                category === entry.id
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-surface-1 text-muted-foreground hover:text-foreground",
              )}
            >
              {categoryLabel(entry.id)} <span className="opacity-60">{entry.count}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-[132px] animate-pulse rounded-2xl border border-border bg-surface-1" />
              ))
            : items.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => openTemplate(template)}
                  className="group flex h-full flex-col rounded-2xl border border-border bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-border/80 hover:shadow-[0_18px_60px_-24px_rgba(0,0,0,0.8)]"
                >
                  <div className="flex items-start gap-3">
                    <TemplateLogo template={template} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium">{template.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
                        {template.slogan || humanize(template.category)}
                      </p>
                    </div>
                    <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1 pt-3">
                    {template.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-border bg-surface-1 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                    <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-primary">
                      <Sparkles className="size-2.5" />
                      deploy
                    </span>
                  </div>
                </button>
              ))}
        </div>
        {!loading && items.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No templates match “{query || humanize(category)}”.
          </div>
        ) : null}
      </section>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg">
          {selected ? (
            <form onSubmit={deploy} className="space-y-4">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <TemplateLogo template={selected} className="size-12" />
                  <div>
                    <DialogTitle>Deploy {selected.name}</DialogTitle>
                    <DialogDescription>{selected.slogan}</DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="service-name">Service name</Label>
                  <Input
                    id="service-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="my-service"
                    spellCheck={false}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="service-project">Project</Label>
                    <select
                      id="service-project"
                      value={projectUuid}
                      onChange={(event) => setProjectUuid(event.target.value)}
                      className="h-9 w-full rounded-lg border border-border bg-surface-1 px-3 text-[12.5px]"
                    >
                      {projects.length === 0 ? <option value="">No projects</option> : null}
                      {projects.map((project) => (
                        <option key={project.uuid} value={project.uuid}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="service-server">Server</Label>
                    <select
                      id="service-server"
                      value={serverUuid}
                      onChange={(event) => setServerUuid(event.target.value)}
                      className="h-9 w-full rounded-lg border border-border bg-surface-1 px-3 text-[12.5px]"
                    >
                      {servers.length === 0 ? <option value="">Space Cloud (automatic)</option> : null}
                      {servers.map((server) => (
                        <option key={server.uuid} value={server.uuid}>
                          {server.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-surface-1 px-3 py-2.5 text-[11.5px] text-muted-foreground">
                  Environment: <span className="font-mono text-foreground">{environments[0]?.name ?? "production"}</span>
                  {" · "}The service deploys immediately and gets a private domain.
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setSelected(null)} disabled={deploying}>
                  Cancel
                </Button>
                <Button type="submit" disabled={deploying || !projectUuid}>
                  {deploying ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  {deploying ? "Deploying…" : "Deploy service"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
