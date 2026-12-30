import { Database } from "lucide-react";
import { getDatabases, getProjects, getServers } from "@/lib/data";
import { ErrorNotice } from "@/components/app/error-notice";
import { resourceKindLabel } from "@/lib/status";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { ResourceIcon } from "@/components/app/resource-icon";
import { ResourceStatusBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { Badge } from "@/components/ui/badge";
import { DatabaseCreateDialog } from "@/components/app/database-create-dialog";
import Link from "next/link";

export const metadata = { title: "Databases" };

export default async function DatabasesPage() {
  const [{ data: databases, ok, error }, projectsRes, serversRes] = await Promise.all([
    getDatabases(),
    getProjects(),
    getServers(),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Databases"
        description="Managed database containers on your servers. Backups, connection strings, and restores live here."
        actions={
          <>
            <Badge variant="outline" className="h-8 gap-1.5 px-3 text-xs">
              <Database className="size-3.5" />
              {databases.length} databases
            </Badge>
            <DatabaseCreateDialog projects={projectsRes.data} servers={serversRes.data} />
          </>
        }
      />

      {databases.length === 0 ? (
        <EmptyState
          icon={Database}
          title="No databases yet"
          description="Create a database in your workspace, then it shows up here with backups and connection info."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {databases.map((db) => (
            <Link
              key={db.uuid}
              href={`/databases/${db.uuid}`}
              className="card-glow group relative overflow-hidden rounded-2xl border border-border bg-card p-5 backdrop-blur-xl transition-colors hover:border-border/80"
            >
              <div className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-zinc-500/10 blur-3xl" />
              <div className="relative flex items-start justify-between gap-3">
                <ResourceIcon type={db.type ?? db.database_type ?? "database"} size="lg" />
                <ResourceStatusBadge status={db.status} />
              </div>
              <h2 className="relative mt-4 text-[16px] font-semibold tracking-tight">{db.name}</h2>
              <p className="relative mt-1 line-clamp-2 min-h-[2.4em] text-[13px] leading-relaxed text-muted-foreground">
                {db.description || `${resourceKindLabel(db.type ?? db.database_type)} instance`}
              </p>
              <div className="relative mt-4 flex flex-wrap items-center gap-2">
                <Badge variant="primary">{resourceKindLabel(db.type ?? db.database_type)}</Badge>
                {db.image && (
                  <span className="rounded-md border border-border bg-surface-1 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {db.image}
                  </span>
                )}
              </div>
              <div className="relative mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                <span className="font-mono">{db.uuid}</span>
                <span>{formatRelativeTime(db.updated_at ?? db.created_at)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!ok && <ErrorNotice message={error} className="mt-5" />}
    </div>
  );
}
