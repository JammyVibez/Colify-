import { notFound } from "next/navigation";
import { getServiceDetail } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ServiceDetail, type ComponentRow } from "@/components/app/service-detail";
import { ErrorNotice } from "@/components/app/error-notice";
import { humanize } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const { service } = await getServiceDetail(uuid);
  return { title: service?.name ?? "Service" };
}

export default async function ServicePage({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const result = await getServiceDetail(uuid);
  if (!result.service) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Service"
        title={result.service.name}
        description={`${humanize((result.service.service_type as string) || result.service.type || "stack")} · deployed from a Space template`}
      />
      {!result.ok ? <ErrorNotice message={result.error} className="mb-5" /> : null}
      <ServiceDetail
        service={result.service}
        envs={result.envs}
        applications={result.applications as ComponentRow[]}
        databases={result.databases as ComponentRow[]}
      />
    </div>
  );
}
