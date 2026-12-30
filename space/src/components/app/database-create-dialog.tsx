"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Database, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Project, Server } from "@/lib/types";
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

const ENGINES = [
  { id: "postgresql", label: "PostgreSQL", hint: "The default for most apps" },
  { id: "mysql", label: "MySQL", hint: "Widely supported relational database" },
  { id: "mariadb", label: "MariaDB", hint: "MySQL-compatible and open" },
  { id: "mongodb", label: "MongoDB", hint: "Document database" },
  { id: "redis", label: "Redis", hint: "Cache, queues, and sessions" },
  { id: "keydb", label: "KeyDB", hint: "Multithreaded Redis alternative" },
  { id: "dragonfly", label: "Dragonfly", hint: "Fast in-memory store" },
  { id: "clickhouse", label: "ClickHouse", hint: "Analytics at scale" },
  { id: "sqlite", label: "SQLite", hint: "File-backed, zero config" },
];

export function DatabaseCreateDialog({ projects, servers }: { projects: Project[]; servers: Server[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [engine, setEngine] = React.useState("postgresql");
  const [name, setName] = React.useState("postgres");
  const [projectUuid, setProjectUuid] = React.useState(projects[0]?.uuid ?? "");
  const [serverUuid, setServerUuid] = React.useState(servers[0]?.uuid ?? "");
  const [pending, setPending] = React.useState(false);

  const environments = projects.find((project) => project.uuid === projectUuid)?.environments ?? [];

  const chooseEngine = (id: string) => {
    setEngine(id);
    setName(id === "postgresql" ? "postgres" : id);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;
    if (!projectUuid) {
      toast.error("Create a project first", { description: "A database needs a project and environment." });
      return;
    }
    setPending(true);
    try {
      const res = await fetch(`/api/coolify/databases/${engine}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name || undefined,
          project_uuid: projectUuid,
          environment_name: environments[0]?.name ?? "production",
          server_uuid: serverUuid || undefined,
          instant_deploy: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { uuid?: string; message?: string; error?: string };
      if (!res.ok || !data.uuid) throw new Error(data.message || data.error || "Could not create the database.");
      toast.success("Database is deploying", { description: "Connection details appear as soon as it is ready." });
      setOpen(false);
      router.push(`/databases/${data.uuid}`);
      router.refresh();
    } catch (error) {
      toast.error("Create failed", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-3.5" />
          New database
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Create a database</DialogTitle>
            <DialogDescription>
              Pick an engine, name it, and Space provisions it on your server with a private network URL.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ENGINES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => chooseEngine(entry.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                  engine === entry.id
                    ? "border-foreground bg-foreground/[0.06]"
                    : "border-border bg-surface-1 hover:border-border/80"
                }`}
              >
                <p className="text-[12.5px] font-medium">{entry.label}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground">{entry.hint}</p>
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="database-name">Name</Label>
              <Input
                id="database-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="my-database"
                spellCheck={false}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="database-project">Project</Label>
              <select
                id="database-project"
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
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="database-server">Server</Label>
            <select
              id="database-server"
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

          <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-1 px-3 py-2.5 text-[11.5px] text-muted-foreground">
            <Database className="size-3.5" />
            Environment: <span className="font-mono text-foreground">{environments[0]?.name ?? "production"}</span>
            {" · "}Private networking is enabled by default.
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !projectUuid}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              {pending ? "Creating…" : "Create database"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
