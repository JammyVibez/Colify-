import { getProfile, getProjects, getServers } from "@/lib/data";
import { DeployWizard } from "@/components/app/deploy-wizard";

export const metadata = { title: "New deploy" };

export default async function DeployPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string; source?: string }>;
}) {
  const { repo, source } = await searchParams;
  const [projectsRes, serversRes, profileRes] = await Promise.all([getProjects(), getServers(), getProfile()]);

  return (
    <DeployWizard
      initialRepo={repo ?? ""}
      initialSource={source === "docker" ? "docker" : "git"}
      plan={profileRes.profile?.plan ?? "free"}
      projects={projectsRes.data}
      servers={serversRes.data}
      error={projectsRes.error ?? serversRes.error ?? profileRes.error ?? null}
    />
  );
}
