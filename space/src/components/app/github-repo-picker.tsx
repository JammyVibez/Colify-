"use client";

import * as React from "react";
import { Check, Github, Loader2, Lock, RefreshCw, Search, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { openGithubOAuth } from "@/lib/github-oauth";
import { cn } from "@/lib/utils";

export type BuildDetection = {
  framework?: string;
  framework_label?: string;
  package_manager?: string | null;
  monorepo?: boolean;
  suggested_root_directory?: string | null;
  suggested_build_pack?: "railpack" | "dockerfile" | "static" | "dockercompose" | "android";
  suggested_port?: number | null;
  suggested_install_command?: string | null;
  suggested_build_command?: string | null;
  suggested_start_command?: string | null;
  node_version?: string | null;
  has_dockerfile?: boolean;
  has_compose?: boolean;
  has_android?: boolean;
};

export type PickedRepo = {
  url: string;
  branch: string;
  buildPack: "railpack" | "dockerfile" | "static" | "dockercompose" | "android";
  fullName?: string;
  private?: boolean;
  detection?: BuildDetection;
};

type GithubStatus = {
  connected: boolean;
  username: string | null;
  oauth_available?: boolean;
  oauth_redirect_uri?: string | null;
};

type GithubRepository = {
  full_name: string;
  name: string;
  private: boolean;
  deployable: boolean;
  default_branch: string;
  description?: string | null;
  language?: string | null;
  updated_at?: string | null;
};

type RepositoryDetail = {
  full_name: string;
  private: boolean;
  deployable: boolean;
  default_branch: string;
  branches: string[];
  build_pack: PickedRepo["buildPack"];
  git_repository: string;
  detection?: BuildDetection;
};

type Props = {
  onSelect: (repo: PickedRepo) => void;
  disabled?: boolean;
};

export function GithubRepoPicker({ onSelect, disabled }: Props) {
  const [status, setStatus] = React.useState<GithubStatus | null>(null);
  const [token, setToken] = React.useState("");
  const [repositories, setRepositories] = React.useState<GithubRepository[]>([]);
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<RepositoryDetail | null>(null);
  const [branch, setBranch] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [loadingRepos, setLoadingRepos] = React.useState(false);
  const [loadingRepo, setLoadingRepo] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [needsReconnect, setNeedsReconnect] = React.useState(false);

  const loadRepositories = React.useCallback(async () => {
    setLoadingRepos(true);
    setError(null);
    try {
      const res = await fetch("/api/coolify/space/github/repositories", { cache: "no-store" });
      const body = (await res.json()) as { repositories?: GithubRepository[]; message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not load your repositories.");
      setRepositories(body.repositories ?? []);
      setNeedsReconnect(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not load your repositories.";
      setError(message);
      if (/rejected|unauthorized|token|401|403/i.test(message)) {
        setNeedsReconnect(true);
      }
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  const loadStatus = React.useCallback(async () => {
    try {
      const res = await fetch("/api/coolify/space/github", { cache: "no-store" });
      const body = (await res.json()) as GithubStatus & { message?: string };
      if (!res.ok) return;
      setStatus({
        connected: Boolean(body.connected),
        username: body.username ?? null,
        oauth_available: Boolean(body.oauth_available),
        oauth_redirect_uri: body.oauth_redirect_uri ?? null,
      });
      setNeedsReconnect(false);
      if (body.connected) void loadRepositories();
    } catch {
      // Keep the manual repository URL option when GitHub status fails.
    }
  }, [loadRepositories]);

  React.useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const connectWithGithub = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await openGithubOAuth("/deploy");
      if (result.status !== "connected") {
        throw new Error(result.reason || "GitHub did not finish the connection.");
      }
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect GitHub.");
    } finally {
      setBusy(false);
    }
  };

  const connect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/coolify/space/github/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim() }),
      });
      const body = (await res.json()) as GithubStatus & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not connect GitHub.");
      setStatus((prev) => ({
        connected: true,
        username: body.username ?? null,
        oauth_available: prev?.oauth_available,
        oauth_redirect_uri: prev?.oauth_redirect_uri ?? null,
      }));
      setToken("");
      setNeedsReconnect(false);
      await loadRepositories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect GitHub.");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    setError(null);
    try {
      await fetch("/api/coolify/space/github", { method: "DELETE" });
      setStatus((prev) => ({
        connected: false,
        username: null,
        oauth_available: prev?.oauth_available,
        oauth_redirect_uri: prev?.oauth_redirect_uri ?? null,
      }));
      setRepositories([]);
      setSelected(null);
      setBranch("");
      setNeedsReconnect(false);
    } finally {
      setBusy(false);
    }
  };

  const pickRepository = async (repository: GithubRepository) => {
    if (loadingRepo) return;
    setLoadingRepo(repository.full_name);
    setError(null);
    try {
      const res = await fetch(
        `/api/coolify/space/github/repositories/${encodeURIComponent(repository.full_name.split("/")[0])}/${encodeURIComponent(repository.full_name.split("/")[1])}`,
        { cache: "no-store" },
      );
      const body = (await res.json()) as RepositoryDetail & { message?: string; error?: string };
      if (!res.ok) throw new Error(body.message || body.error || "Could not read this repository.");
      setSelected(body);
      setBranch(body.default_branch);
      onSelect({
        url: body.git_repository,
        branch: body.default_branch,
        buildPack: body.build_pack,
        fullName: body.full_name,
        private: body.private,
        detection: body.detection,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read this repository.");
    } finally {
      setLoadingRepo(null);
    }
  };

  const changeBranch = (next: string) => {
    setBranch(next);
    if (selected) {
      onSelect({
        url: selected.git_repository,
        branch: next,
        buildPack: selected.build_pack,
        fullName: selected.full_name,
        private: selected.private,
        detection: selected.detection,
      });
    }
  };

  const filtered = repositories.filter((repo) =>
    repo.full_name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <div className="mb-5 min-w-0 overflow-hidden rounded-xl border border-border bg-surface-1 p-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2">
          <Github className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium">GitHub</p>
          <p className="truncate text-[11.5px] text-muted-foreground">
            {status?.connected && !needsReconnect
              ? `Connected as ${status.username ?? "GitHub user"}. Pick a public or private repository.`
              : needsReconnect
                ? "GitHub needs to be reconnected before repositories can load."
                : "Connect GitHub to pick a repository in one click."}
          </p>
        </div>
        {status?.connected && !needsReconnect && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto shrink-0"
            onClick={() => void disconnect()}
            disabled={busy || disabled}
          >
            <Unplug className="size-3.5" />
            Disconnect
          </Button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 break-words rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[12px] leading-relaxed text-foreground"
        >
          {error}
        </p>
      )}

      {status === null && (
        <p className="mt-3 text-[12px] text-muted-foreground">Checking GitHub connection...</p>
      )}

      {status && (!status.connected || needsReconnect) && (
        <div className="mt-3 space-y-3">
          {status.oauth_available ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                onClick={() => void connectWithGithub()}
                disabled={busy || disabled}
                className="sm:min-w-44"
              >
                {busy ? <Loader2 className="size-4 animate-spin" /> : <Github className="size-4" />}
                Connect GitHub
              </Button>
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                Authorize Space once. Then pick any public or private repository.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-[11.5px] leading-relaxed text-muted-foreground">
              One-click GitHub OAuth is not configured on this instance. A platform admin can add{" "}
              <code className="break-all font-mono text-[11px]">SPACE_GITHUB_CLIENT_ID</code> and{" "}
              <code className="break-all font-mono text-[11px]">SPACE_GITHUB_CLIENT_SECRET</code>. Until then, use a
              personal access token.
            </div>
          )}

          <details className="group rounded-lg border border-border bg-card px-3 py-2">
            <summary className="cursor-pointer list-none text-[11.5px] font-medium text-muted-foreground transition-colors hover:text-foreground">
              Use a personal access token instead
            </summary>
            <form onSubmit={connect} className="mt-3 space-y-2">
              <Label htmlFor="github-token">GitHub personal access token</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="github-token"
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ghp_..."
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono text-[13px]"
                  disabled={busy || disabled}
                />
                <Button type="submit" size="default" disabled={busy || disabled || token.trim().length < 20}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                  Connect
                </Button>
              </div>
              <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                Create a fine-grained or classic token with read access to your repositories. Space stores it encrypted
                and never shows it again.
              </p>
            </form>
          </details>
        </div>
      )}

      {status?.connected && !needsReconnect && (
        <div className="mt-3 space-y-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search repositories"
                className="w-full min-w-0 pl-8 text-[13px]"
                disabled={disabled}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="shrink-0"
              onClick={() => void loadRepositories()}
              disabled={loadingRepos || disabled}
            >
              <RefreshCw className={cn("size-3.5", loadingRepos && "animate-spin")} />
            </Button>
          </div>

          <div
            className="h-56 overflow-y-auto overflow-x-hidden overscroll-contain rounded-lg border border-border bg-card"
            aria-busy={loadingRepos}
          >
            {loadingRepos ? (
              <div className="divide-y divide-border" aria-label="Loading repositories">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-2 px-3 py-2.5">
                    <span className="size-3.5 shrink-0 animate-pulse rounded bg-surface-3" />
                    <span className="min-w-0 flex-1 space-y-1.5">
                      <span className="block h-2.5 w-2/3 animate-pulse rounded bg-surface-3" />
                      <span className="block h-2 w-1/2 animate-pulse rounded bg-surface-3" />
                    </span>
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <p className="flex h-full items-center justify-center px-3 text-center text-[12px] text-muted-foreground">
                No repositories found.
              </p>
            ) : (
              filtered.map((repo) => {
                const active = selected?.full_name === repo.full_name;
                return (
                  <button
                    key={repo.full_name}
                    type="button"
                    onClick={() => void pickRepository(repo)}
                    disabled={disabled || loadingRepo !== null}
                    className={cn(
                      "flex w-full min-w-0 items-center gap-2 border-b border-border px-3 py-2.5 text-left last:border-b-0 transition-colors",
                      active ? "bg-primary/[0.09]" : "hover:bg-surface-2",
                    )}
                  >
                    {loadingRepo === repo.full_name ? (
                      <Loader2 className="size-3.5 shrink-0 animate-spin" />
                    ) : active ? (
                      <Check className="size-3.5 shrink-0" />
                    ) : repo.private ? (
                      <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                    ) : (
                      <Github className="size-3.5 shrink-0 text-muted-foreground" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[12.5px]">{repo.full_name}</span>
                      {repo.description && (
                        <span className="block truncate text-[11px] text-muted-foreground">{repo.description}</span>
                      )}
                    </span>
                    {repo.private && (
                      <span className="shrink-0 rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Private
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {selected && (
            <div className="grid min-w-0 gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="github-branch" className="block truncate text-[12px]" title={selected.full_name}>
                  Branch for {selected.full_name}
                </Label>
                <select
                  id="github-branch"
                  value={branch}
                  onChange={(e) => changeBranch(e.target.value)}
                  disabled={disabled}
                  className="h-9 w-full min-w-0 rounded-lg border border-input bg-surface-1 px-3 text-[13px] outline-none focus-visible:border-primary/60"
                >
                  {selected.branches.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="min-w-0 truncate text-[11.5px] text-muted-foreground">
                Auto-detected build: <span className="font-mono text-foreground">{selected.build_pack}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
