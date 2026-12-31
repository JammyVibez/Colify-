import { getAdminOverview, getVpsHealth } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { AdminView } from "@/components/app/admin-view";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [{ overview, error }, { health, error: healthError }] = await Promise.all([
    getAdminOverview(),
    getVpsHealth(),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Platform"
        title="Admin"
        description="Review the host, accounts, plans, resources, and deployments."
      />
      <AdminView
        overview={overview}
        error={error}
        vps={overview ? health : null}
        vpsError={overview ? healthError : null}
      />
    </div>
  );
}
