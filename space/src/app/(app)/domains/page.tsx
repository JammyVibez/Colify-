import { getDomainsOverview } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { DomainsOverviewView } from "@/components/app/domains-overview";
import { ErrorNotice } from "@/components/app/error-notice";

export const metadata = { title: "Domains" };

export default async function DomainsPage() {
  const { data, ok, error } = await getDomainsOverview(false);

  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Domains"
        description="Every public hostname in your workspace, with DNS and HTTPS status in one place."
      />
      {!ok && <ErrorNotice message={error} className="mb-5" />}
      {data ? (
        <DomainsOverviewView initial={data} />
      ) : (
        <ErrorNotice message={error ?? "Domains are unavailable right now."} />
      )}
    </div>
  );
}
