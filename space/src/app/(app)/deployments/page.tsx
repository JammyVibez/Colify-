import { getDeployments } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { DeploymentsList } from "@/components/app/deployments-list";
import { ErrorNotice } from "@/components/app/error-notice";
import { Button } from "@/components/ui/button";
import { Rocket } from "lucide-react";
import Link from "next/link";

export const metadata = { title: "Deployments" };

export default async function DeploymentsPage() {
  const { data: deployments, ok, error } = await getDeployments();

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title="Deployments"
        description="Every build across your workspace, newest first. Open an application to inspect logs or roll back."
        actions={
          <Button asChild size="sm">
            <Link href="/deploy">
              <Rocket className="size-3.5" />
              New deploy
            </Link>
          </Button>
        }
      />
      {!ok && <ErrorNotice message={error} className="mb-5" />}
      <DeploymentsList deployments={deployments} />
    </div>
  );
}
