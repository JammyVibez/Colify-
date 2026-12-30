import { getApplications } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ApplicationsList } from "@/components/app/applications-list";
import { ErrorNotice } from "@/components/app/error-notice";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Plus } from "lucide-react";

export const metadata = { title: "Applications" };

export default async function ApplicationsPage() {
  const { data: apps, ok, error } = await getApplications();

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
      {!ok && <ErrorNotice message={error} className="mb-5" />}
      <ApplicationsList apps={apps} />
    </div>
  );
}
