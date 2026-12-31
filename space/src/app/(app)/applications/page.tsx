import { getApplications } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ApplicationsList } from "@/components/app/applications-list";
import { ErrorNotice } from "@/components/app/error-notice";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Boxes, CircleAlert, CircleCheckBig, GitBranch, Plus } from "lucide-react";
import { SummaryStrip } from "@/components/app/summary-strip";
import { resourceState } from "@/lib/status";

export const metadata = { title: "Applications" };

export default async function ApplicationsPage() {
  const { data: apps, ok, error } = await getApplications();
  const running = apps.filter((app) => resourceState(app.status) === "running").length;
  const gitBacked = apps.filter((app) => Boolean(app.git_repository)).length;

  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Applications"
        description="Every app in your workspace. Deploy, inspect, and roll back from one page."
        actions={
          <Button asChild size="sm">
            <Link href="/deploy">
              <Plus className="size-3.5" />
              New deploy
            </Link>
          </Button>
        }
      />
      <SummaryStrip
        items={[
          { label: "Applications", value: apps.length, detail: "in this workspace", icon: Boxes },
          { label: "Running", value: running, detail: "serving now", icon: CircleCheckBig, tone: "success" },
          { label: "Needs attention", value: Math.max(0, apps.length - running), detail: "stopped or unknown", icon: CircleAlert, tone: apps.length - running > 0 ? "warning" : "default" },
          { label: "Git backed", value: gitBacked, detail: "auto-deploy ready", icon: GitBranch },
        ]}
      />
      {!ok && <ErrorNotice message={error} className="mb-5" />}
      <ApplicationsList apps={apps} />
    </div>
  );
}
