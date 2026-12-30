import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Boxes, Database, Layers, Server, Trash2 } from "lucide-react";
import { getProjectDetail } from "@/lib/data";
import { ConfirmAction } from "@/components/app/confirm-action";
import { ErrorNotice } from "@/components/app/error-notice";
import { PageHeader } from "@/components/app/page-header";
import { ResourceIcon } from "@/components/app/resource-icon";
import { ResourceStatusBadge } from "@/components/app/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatRelativeTime } from "@/lib/utils";

export const metadata = { title: "Project" };

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ uuid: string }>;
}) {
  const { uuid } = await params;
  const { project, environments, ok, error } = await getProjectDetail(uuid);
  if (!project && ok) notFound();
  if (!project) {
    return (
      <div>
        <div className="mb-4">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link href="/projects">
              <ArrowLeft className="size-3.5" />
              All projects
            </Link>
          </Button>
        </div>
        <ErrorNotice message={error} />
      </div>
    );
  }

  const applications = environments.flatMap((env) => env.applications ?? []);
  const databases = environments.flatMap((env) => env.databases ?? []);
  const services = environments.flatMap((env) => env.services ?? []);

  return (
    <div>
      <div className="mb-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/projects">
            <ArrowLeft className="size-3.5" />
            All projects
          </Link>
        </Button>
      </div>

      <PageHeader
        eyebrow="Project"
        title={project.name}
        description={project.description || "No description for this project yet."}
        actions={
          <>
            <Badge variant="outline" className="max-w-full truncate font-mono" title={project.uuid}>
              {project.uuid}
            </Badge>
            <Button asChild size="sm">
              <Link href="/deploy">
                <ArrowUpRight className="size-3.5" />
                Deploy to project
              </Link>
            </Button>
            <ConfirmAction
              endpoint={`projects/${encodeURIComponent(project.uuid)}?delete_resources=1`}
              title={`Delete ${project.name}?`}
              description={`This permanently deletes the project, its environments, and every app, database, and service inside it (${applications.length} app${applications.length === 1 ? "" : "s"}, ${databases.length} database${databases.length === 1 ? "" : "s"}, ${services.length} service${services.length === 1 ? "" : "s"}). Running containers are stopped and removed. This cannot be undone.`}
              successTitle={`${project.name} deleted`}
              confirmLabel="Delete project"
              pendingLabel="Deleting project"
              redirectTo="/projects"
              variant="outline"
            >
              <Trash2 className="size-3.5" />
              Delete project
            </ConfirmAction>
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Applications", value: applications.length, icon: Boxes },
          { label: "Databases", value: databases.length, icon: Database },
          { label: "Services", value: services.length, icon: Layers },
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground">
                <item.icon className="size-4" />
              </span>
              <div>
                <p className="text-xl font-semibold leading-none tracking-tight">{item.value}</p>
                <p className="mt-1 text-[11.5px] text-muted-foreground">{item.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        {environments.length === 0 && (
          <Card className="p-6 text-sm text-muted-foreground">This project has no environments.</Card>
        )}
        {environments.map((env) => {
          const apps = env.applications ?? [];
          const dbs = env.databases ?? [];
          const svcs = env.services ?? [];
          const total = apps.length + dbs.length + svcs.length;
          return (
            <section key={env.uuid || env.name} className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground/80">
                    <Layers className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-[14px] font-semibold tracking-tight">{env.name}</h2>
                    <p className="text-[11.5px] text-muted-foreground">
                      {env.description || `${total} resource${total === 1 ? "" : "s"}`}
                    </p>
                  </div>
                </div>
                <Badge variant="outline">{total} resources</Badge>
              </div>

              {total === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                  <Server className="size-5 text-muted-foreground/60" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    Nothing deployed to {env.name} yet.
                  </p>
                  <Button asChild size="sm" variant="secondary" className="mt-3">
                    <Link href="/deploy">Deploy here</Link>
                  </Button>
                </div>
              ) : (
                <CardContent className="divide-y divide-border/60 p-2">
                  {apps.map((app) => (
                    <Link
                      key={app.uuid}
                      href={`/applications/${app.uuid}`}
                      className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-surface-2"
                    >
                      <ResourceIcon type="application" size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">{app.name}</p>
                        <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                          {app.fqdn || app.git_repository?.replace(/^https?:\/\//, "") || "Application"}
                        </p>
                      </div>
                      <span className="hidden text-[11px] text-muted-foreground sm:inline">
                        {formatRelativeTime(app.updated_at ?? app.created_at)}
                      </span>
                      <ResourceStatusBadge status={app.status} />
                    </Link>
                  ))}
                  {dbs.map((db) => (
                    <Link
                      key={db.uuid}
                      href="/databases"
                      className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-surface-2"
                    >
                      <ResourceIcon type={db.type ?? db.database_type ?? "database"} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">{db.name}</p>
                        <p className="truncate text-[10.5px] text-muted-foreground">
                          {db.image || db.description || "Database"}
                        </p>
                      </div>
                      <ResourceStatusBadge status={db.status} />
                    </Link>
                  ))}
                  {svcs.map((svc) => (
                    <div key={svc.uuid} className="flex items-center gap-3 rounded-xl px-3 py-3">
                      <ResourceIcon type="service" size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">{svc.name}</p>
                        <p className="truncate text-[10.5px] text-muted-foreground">
                          {svc.description || svc.type || "Service"}
                        </p>
                      </div>
                      <ResourceStatusBadge status={svc.status} />
                    </div>
                  ))}
                </CardContent>
              )}
            </section>
          );
        })}
      </div>

      {!ok && <ErrorNotice message={error} className="mt-5" />}
    </div>
  );
}
