import { Suspense } from "react";
import { getDeployments } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { DeploymentsList } from "@/components/app/deployments-list";
import { DeploymentsSkeleton } from "@/components/app/deployments-skeleton";
import { ErrorNotice } from "@/components/app/error-notice";
import { Button } from "@/components/ui/button";
import { CircleCheckBig, CircleX, Loader2, Rocket } from "lucide-react";
import { SummaryStrip } from "@/components/app/summary-strip";
import { deploymentKind } from "@/lib/status";
import Link from "next/link";

export const metadata = { title: "Deployments" };

export default function DeploymentsPage() {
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

      <Suspense fallback={<DeploymentsSkeleton />}>
        <DeploymentsContent />
      </Suspense>
    </div>
  );
}

async function DeploymentsContent() {
  const { data: deployments, ok, error } = await getDeployments();
  const counts = deployments.reduce(
    (acc, deployment) => {
      const kind = deploymentKind(deployment.status);
      if (kind === "success") acc.success += 1;
      if (kind === "failed") acc.failed += 1;
      if (kind === "running" || kind === "queued") acc.active += 1;
      return acc;
    },
    { success: 0, failed: 0, active: 0 },
  );

  return (
    <>
      <SummaryStrip
        items={[
          { label: "Recent builds", value: deployments.length, detail: "across this workspace", icon: Rocket },
          { label: "Ready", value: counts.success, detail: "finished cleanly", icon: CircleCheckBig, tone: "success" },
          { label: "Active", value: counts.active, detail: "running or queued", icon: Loader2, tone: counts.active > 0 ? "warning" : "default" },
          { label: "Failed", value: counts.failed, detail: "need a retry", icon: CircleX, tone: counts.failed > 0 ? "danger" : "default" },
        ]}
      />
      {!ok && <ErrorNotice message={error} className="mb-5" />}
      <DeploymentsList deployments={deployments} />
    </>
  );
}
