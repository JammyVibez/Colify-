import { getAdminOverview } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { AdminView } from "@/components/app/admin-view";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { overview, error } = await getAdminOverview();

  return (
    <div>
      <PageHeader
        eyebrow="Platform"
        title="Admin"
        description="Monitor accounts, plans, resources, deployments, and abuse signals."
      />
      <AdminView overview={overview} error={error} />
    </div>
  );
}
