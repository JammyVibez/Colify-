import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, FolderKanban, FolderOpen, Layers, Sparkles } from "lucide-react";
import { SummaryStrip } from "@/components/app/summary-strip";
import { getProjects } from "@/lib/data";
import { ErrorNotice } from "@/components/app/error-notice";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { NewProjectDialog } from "@/components/app/new-project-dialog";
import { EmptyState } from "@/components/app/empty-state";
import { ProjectsGridSkeleton } from "@/components/app/projects-skeleton";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Projects"
        description="Group apps, databases, and services by product. Every project gets its own environments and secrets."
        actions={<NewProjectDialog />}
      />

      <Suspense fallback={<ProjectsGridSkeleton />}>
        <ProjectsContent />
      </Suspense>
    </div>
  );
}

async function ProjectsContent() {
  const { data: projects, ok, error } = await getProjects();
  const environments = projects.reduce((sum, project) => sum + (project.environments?.length ?? 0), 0);
  const described = projects.filter((project) => Boolean(project.description?.trim())).length;

  return (
    <>
      <SummaryStrip
        items={[
          { label: "Projects", value: projects.length, detail: "grouping resources", icon: FolderKanban },
          { label: "Environments", value: environments, detail: "production and preview", icon: Layers },
          { label: "Documented", value: described, detail: "with a description", icon: FolderOpen },
          { label: "Ready to ship", value: projects.length > 0 ? "Yes" : "Start", detail: "connect a repository", icon: Sparkles },
        ]}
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
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.uuid}
              href={`/projects/${project.uuid}`}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-surface-1 hover:shadow-[0_24px_50px_-32px_rgba(0,0,0,0.35)] active:scale-[0.995] sm:p-5"
            >
              <div className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-primary/10 opacity-60 blur-3xl transition-opacity duration-300 group-hover:opacity-100" />
              <div className="relative flex items-start justify-between">
                <span className="flex size-10 items-center justify-center rounded-2xl border border-border bg-surface-2 text-foreground sm:size-11">
                  <FolderKanban className="size-4.5 sm:size-5" />
                </span>
                <ArrowUpRight className="size-4 text-muted-foreground transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
              <h2 className="relative mt-3.5 text-[15.5px] font-semibold tracking-tight sm:mt-4 sm:text-[16px]">
                {project.name}
              </h2>
              <p className="relative mt-1 line-clamp-2 flex-1 text-[12.5px] leading-relaxed text-muted-foreground sm:text-[13px]">
                {project.description || "No description"}
              </p>
              <div className="relative mt-3 flex flex-wrap items-center gap-1.5 sm:mt-4">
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
              <div className="relative mt-3 flex items-center justify-between gap-3 border-t border-border/70 pt-3 text-[10.5px] text-muted-foreground sm:mt-4 sm:text-[11px]">
                <span className="truncate font-mono">{project.uuid}</span>
                <span className="shrink-0">{formatRelativeTime(project.updated_at ?? project.created_at)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!ok && <ErrorNotice message={error} className="mt-6" />}
    </>
  );
}
