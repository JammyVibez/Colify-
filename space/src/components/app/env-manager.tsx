"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste, Eye, EyeOff, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { EnvVar } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type ParsedEnv = { key: string; value: string };

function parseDotenv(text: string): { entries: ParsedEnv[]; ignored: number } {
  const entries: ParsedEnv[] = [];
  const seen = new Set<string>();
  let ignored = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("export ")) line = line.slice(7).trim();

    const separator = line.indexOf("=");
    if (separator < 1) {
      ignored += 1;
      continue;
    }

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) || seen.has(key)) {
      ignored += 1;
      continue;
    }

    seen.add(key);
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    entries.push({ key, value });
  }

  return { entries, ignored };
}

export function EnvManager({
  applicationUuid,
  envs,
  basePath,
  title = "Environment variables",
  description,
}: {
  applicationUuid: string;
  envs: EnvVar[];
  basePath?: string;
  title?: string;
  description?: string;
}) {
  const router = useRouter();
  const resourcePath = basePath ?? `applications/${encodeURIComponent(applicationUuid)}`;
  // Coolify keeps a preview copy of every normal variable. Group both rows by key so
  // the list shows one entry per variable, and delete removes the copies together.
  const groupRows = React.useCallback((list: EnvVar[]) => {
    const rows = new Map<string, { row: EnvVar; uuids: string[]; previewOnly: boolean }>();
    for (const env of list) {
      const existing = rows.get(env.key);
      if (!existing) {
        rows.set(env.key, { row: env, uuids: [env.uuid], previewOnly: Boolean(env.is_preview) });
      } else {
        existing.uuids.push(env.uuid);
        if (!env.is_preview) {
          existing.row = env;
          existing.previewOnly = false;
        }
      }
    }
    return rows;
  }, []);

  const [items, setItems] = React.useState<EnvVar[]>(envs);
  const [revealed, setRevealed] = React.useState<Record<string, boolean>>({});
  const [adding, setAdding] = React.useState(false);
  const [keyValue, setKeyValue] = React.useState("");
  const [valueValue, setValueValue] = React.useState("");
  const [isPreview, setIsPreview] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = React.useState(false);
  const [pasteText, setPasteText] = React.useState("");
  const [pastePending, setPastePending] = React.useState(false);
  const [pasteError, setPasteError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setItems(envs);
  }, [envs]);

  const rows = React.useMemo(() => Array.from(groupRows(items).values()), [items, groupRows]);
  const parsedPaste = React.useMemo(() => parseDotenv(pasteText), [pasteText]);

  const importPaste = async () => {
    if (pastePending) return;
    if (parsedPaste.entries.length === 0) {
      setPasteError("Paste at least one KEY=value line.");
      return;
    }

    setPastePending(true);
    setPasteError(null);
    try {
      const isApplication = resourcePath.startsWith("applications/");
      const res = await fetch(
        isApplication
          ? `/api/coolify/space/ops/applications/${encodeURIComponent(applicationUuid)}/env`
          : `/api/coolify/${resourcePath}/envs/bulk`,
        {
          method: isApplication ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isApplication
              ? { env: pasteText }
              : {
                  data: parsedPaste.entries.map((entry) => ({
                    key: entry.key,
                    value: entry.value,
                    is_preview: false,
                  })),
                },
          ),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        imported?: number;
      };
      if (!res.ok) {
        throw new Error(data.error || data.message || "Could not import the variables.");
      }

      const count = typeof data.imported === "number" ? data.imported : parsedPaste.entries.length;
      toast.success(`${count} variable${count === 1 ? "" : "s"} imported`, {
        description: "Deploy again to apply the new environment.",
      });
      setPasteOpen(false);
      setPasteText("");
      router.refresh();
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : "Could not import the variables.");
    } finally {
      setPastePending(false);
    }
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const key = keyValue.trim().toUpperCase().replace(/\s+/g, "_");
    if (!key) {
      setError("Variable key is required.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/coolify/${resourcePath}/envs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: valueValue, is_preview: isPreview }),
      });
      const data = (await res.json()) as { error?: string; message?: string; uuid?: string; env?: { uuid?: string } };
      if (!res.ok) {
        throw new Error(data.error || data.message || "Could not save the variable.");
      }
      const createdUuid = data.uuid || data.env?.uuid;
      if (createdUuid) {
        setItems((prev) =>
          prev.some((item) => item.uuid === createdUuid)
            ? prev
            : [
                ...prev,
                {
                  uuid: createdUuid,
                  key,
                  value: valueValue,
                  is_preview: isPreview,
                },
              ],
        );
      }
      setKeyValue("");
      setValueValue("");
      setIsPreview(false);
      setAdding(false);
      toast.success("Variable saved", { description: key });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  };

  const remove = async (env: EnvVar, uuids: string[]) => {
    setDeleting(env.uuid);
    try {
      for (const uuid of uuids) {
        const res = await fetch(
          `/api/coolify/${resourcePath}/envs/${encodeURIComponent(uuid)}`,
          { method: "DELETE" },
        );
        if (res.ok || res.status === 404) continue;
        const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        throw new Error(data.error || data.message || "Could not delete the variable.");
      }
      setItems((prev) => prev.filter((item) => item.key !== env.key));
      toast.success("Variable deleted", { description: env.key });
      router.refresh();
    } catch (err) {
      toast.error("Delete failed", {
        description: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {description ?? `${rows.length} variable${rows.length === 1 ? "" : "s"} · stored in your Space workspace`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setPasteError(null);
              setPasteOpen(true);
            }}
          >
            <ClipboardPaste className="size-3.5" />
            Paste .env
          </Button>
          <Button size="sm" variant={adding ? "secondary" : "default"} onClick={() => setAdding((v) => !v)}>
            <Plus className="size-3.5" />
            {adding ? "Close" : "Add variable"}
          </Button>
        </div>
      </div>

      {adding && (
        <form
          onSubmit={add}
          className="mt-4 rounded-xl border border-primary/30 bg-primary/[0.05] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_1.3fr]">
            <div className="space-y-1.5">
              <label htmlFor="env-key" className="text-[12px] font-medium text-muted-foreground">
                Key
              </label>
              <Input
                id="env-key"
                value={keyValue}
                onChange={(e) => setKeyValue(e.target.value)}
                placeholder="API_KEY"
                spellCheck={false}
                className="font-mono text-[13px] uppercase"
                disabled={pending}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="env-value" className="text-[12px] font-medium text-muted-foreground">
                Value
              </label>
              <Input
                id="env-value"
                value={valueValue}
                onChange={(e) => setValueValue(e.target.value)}
                placeholder="your-secret-value"
                spellCheck={false}
                className="font-mono text-[13px]"
                disabled={pending}
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted-foreground">
              <Switch checked={isPreview} onCheckedChange={setIsPreview} disabled={pending} />
              Available in preview deployments
            </label>
            <div className="flex items-center gap-2">
              {error && <span className="text-[12px] text-foreground">{error}</span>}
              <Button type="submit" size="sm" disabled={pending}>
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : <KeyRound className="size-3.5" />}
                Save variable
              </Button>
            </div>
          </div>
        </form>
      )}

      <div className="mt-4 overflow-hidden rounded-xl border border-border">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
            <KeyRound className="size-5 text-muted-foreground/60" />
            <p className="mt-2 text-sm text-muted-foreground">
              No environment variables yet. Add your first one.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {rows.map(({ row: env, uuids, previewOnly }) => {
              const shown = Boolean(revealed[env.uuid]);
              const value = env.value ?? env.real_value ?? "";
              return (
                <div key={env.uuid} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-mono text-[12.5px] font-medium text-foreground">
                        {env.key}
                      </span>
                      {previewOnly && (
                        <Badge variant="primary" className="text-[9.5px]">
                          preview only
                        </Badge>
                      )}
                    </div>
                    <p
                      className={cn(
                        "mt-1 truncate font-mono text-[11.5px] text-muted-foreground",
                        !shown && "tracking-[0.18em]",
                      )}
                    >
                      {shown ? value || "(empty)" : "•".repeat(Math.min(22, Math.max(8, value.length)))}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => ({ ...prev, [env.uuid]: !prev[env.uuid] }))}
                    aria-label={shown ? `Hide ${env.key}` : `Show ${env.key}`}
                    className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    {shown ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(env, uuids)}
                    disabled={deleting === env.uuid}
                    aria-label={`Delete ${env.key}`}
                    className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground disabled:opacity-50"
                  >
                    {deleting === env.uuid ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog open={pasteOpen} onOpenChange={setPasteOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Paste environment variables</DialogTitle>
            <DialogDescription>
              Drop in a .env file or paste KEY=value lines. Comments, blank lines, and <code>export</code>{" "}
              prefixes are ignored.
            </DialogDescription>
          </DialogHeader>

          <Textarea
            value={pasteText}
            onChange={(event) => {
              setPasteText(event.target.value);
              setPasteError(null);
            }}
            placeholder={"DATABASE_URL=postgres://user:pass@host:5432/db\nSTRIPE_SECRET_KEY=sk_live_...\n# comments are skipped\nNEXT_PUBLIC_API_URL=https://api.example.com"}
            spellCheck={false}
            className="min-h-[220px] resize-y font-mono text-[12px] leading-relaxed"
            autoFocus
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono text-[10px]">
                {parsedPaste.entries.length} detected
              </Badge>
              {parsedPaste.ignored > 0 && (
                <span className="text-[11.5px] text-muted-foreground">
                  {parsedPaste.ignored} line{parsedPaste.ignored === 1 ? "" : "s"} skipped
                </span>
              )}
            </div>
            <span className="text-[11.5px] text-muted-foreground">
              Values are stored encrypted and hidden by default.
            </span>
          </div>

          {parsedPaste.entries.length > 0 && (
            <div className="max-h-36 overflow-auto rounded-xl border border-border bg-surface-1 p-3">
              <div className="flex flex-wrap gap-1.5">
                {parsedPaste.entries.map((entry) => (
                  <span
                    key={entry.key}
                    className="rounded-md border border-border bg-background/60 px-1.5 py-0.5 font-mono text-[10.5px] text-foreground/80"
                  >
                    {entry.key}
                  </span>
                ))}
              </div>
            </div>
          )}

          {pasteError && (
            <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-[12.5px] text-destructive">
              {pasteError}
            </p>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setPasteOpen(false)} disabled={pastePending}>
              Cancel
            </Button>
            <Button
              onClick={() => void importPaste()}
              disabled={pastePending || parsedPaste.entries.length === 0}
            >
              {pastePending ? <Loader2 className="size-3.5 animate-spin" /> : <ClipboardPaste className="size-3.5" />}
              Import {parsedPaste.entries.length || ""} variable
              {parsedPaste.entries.length === 1 ? "" : "s"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
