import { getProjects, getServers } from "@/lib/data";
import { DeployWizard } from "@/components/app/deploy-wizard";

export const metadata = { title: "New deploy" };

export default async function DeployPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string }>;
}) {
  const { repo } = await searchParams;
  const [projectsRes, serversRes] = await Promise.all([getProjects(), getServers()]);

  return (
    <DeployWizard
      initialRepo={repo ?? ""}
      projects={projectsRes.data}
      servers={serversRes.data}
      error={projectsRes.error ?? serversRes.error ?? null}
    />
  );
}
