import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Boxes, Database, Layers, Server, Trash2 } from "lucide-react";
import { getProject, getProjectEnvironments } from "@/lib/data";
import { ConfirmAction } from "@/components/app/confirm-action";
import { ErrorNotice } from "@/components/app/error-notice";
import { PageHeader } from "@/components/app/page-header";
import { ProjectResourcesSkeleton } from "@/components/app/project-detail-skeleton";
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
  const projectPromise = getProject(uuid);
  const environmentsPromise = getProjectEnvironments(uuid);
  const { project, ok, error } = await projectPromise;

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
              endpoint={`projects/${encodeURIComponent(project.uuid)}?delete_resources=1&delete_backups=1`}
              title={`Delete ${project.name}?`}
              description="This permanently deletes the project, its environments, every app, database, and service inside it, and their backups. Running containers, images, volumes, and networks are removed from the server. This cannot be undone."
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

      <Suspense fallback={<ProjectResourcesSkeleton />}>
        <ProjectResources environmentsPromise={environmentsPromise} />
      </Suspense>
    </div>
  );
}

async function ProjectResources({
  environmentsPromise,
}: {
  environmentsPromise: ReturnType<typeof getProjectEnvironments>;
}) {
  const { environments, ok, error } = await environmentsPromise;
  const applications = environments.flatMap((env) => env.applications ?? []);
  const databases = environments.flatMap((env) => env.databases ?? []);
  const services = environments.flatMap((env) => env.services ?? []);

  return (
    <>
      <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: "Applications", value: applications.length, icon: Boxes },
          { label: "Databases", value: databases.length, icon: Database },
          { label: "Services", value: services.length, icon: Layers },
        ].map((item) => (
          <Card key={item.label} className="p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-foreground sm:flex">
                <item.icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-semibold leading-none tracking-tight sm:text-xl">{item.value}</p>
                <p className="mt-1 truncate text-[10.5px] text-muted-foreground sm:text-[11.5px]">{item.label}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        {environments.length === 0 && (
          <Card className="p-5 text-sm text-muted-foreground sm:p-6">This project has no environments.</Card>
        )}
        {environments.map((env) => {
          const apps = env.applications ?? [];
          const dbs = env.databases ?? [];
          const svcs = env.services ?? [];
          const total = apps.length + dbs.length + svcs.length;
          return (
            <section key={env.uuid || env.name} className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3.5 sm:px-5">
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
                      className="group flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-surface-2"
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
                      className="group flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-surface-2"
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
    </>
  );
}
