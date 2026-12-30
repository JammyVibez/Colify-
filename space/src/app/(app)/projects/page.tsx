import Link from "next/link";
import { ArrowUpRight, FolderKanban, Layers } from "lucide-react";
import { getProjects } from "@/lib/data";
import { ErrorNotice } from "@/components/app/error-notice";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { NewProjectDialog } from "@/components/app/new-project-dialog";
import { EmptyState } from "@/components/app/empty-state";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const { data: projects, ok, error } = await getProjects();

  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Projects"
        description="Group apps, databases, and services by product. Every project gets its own environments and secrets."
        actions={<NewProjectDialog />}
      />

      {projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project to start organizing deployments."
          actionHref="/deploy"
          actionLabel="Deploy an app"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.uuid}
              href={`/projects/${project.uuid}`}
              className="card-glow group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-5 backdrop-blur-xl transition-all hover:border-primary/35 hover:bg-surface-1"
            >
              <div className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-primary/10 blur-3xl transition-opacity group-hover:opacity-100 opacity-60" />
              <div className="relative flex items-start justify-between">
                <span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-gradient-to-br from-primary/25 to-[#a1a1aa]/10 text-foreground shadow-[0_1px_0_rgba(255,255,255,0.07)_inset]">
                  <FolderKanban className="size-5" />
                </span>
                <ArrowUpRight className="size-4 text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
              <h2 className="relative mt-4 text-[16px] font-semibold tracking-tight">{project.name}</h2>
              <p className="relative mt-1 line-clamp-2 flex-1 text-[13px] leading-relaxed text-muted-foreground">
                {project.description || "No description"}
              </p>
              <div className="relative mt-4 flex flex-wrap items-center gap-1.5">
                {(project.environments ?? []).map((env) => (
                  <span
                    key={env.uuid || env.name}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-1 px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                  >
                    <Layers className="size-2.5" />
                    {env.name}
                  </span>
                ))}
                {(project.environments ?? []).length === 0 && (
                  <span className="rounded-full border border-border bg-surface-1 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    default
                  </span>
                )}
              </div>
              <div className="relative mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                <span className="font-mono">{project.uuid}</span>
                <span>{formatRelativeTime(project.updated_at ?? project.created_at)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!ok && <ErrorNotice message={error} className="mt-6" />}
    </div>
  );
}
