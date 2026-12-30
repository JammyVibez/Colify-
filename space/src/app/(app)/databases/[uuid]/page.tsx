import { notFound } from "next/navigation";
import { getDatabaseDetail } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { DatabaseDetail } from "@/components/app/database-detail";
import { ErrorNotice } from "@/components/app/error-notice";
import { humanize } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const { database } = await getDatabaseDetail(uuid);
  return { title: database?.name ?? "Database" };
}

export default async function DatabasePage({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  const result = await getDatabaseDetail(uuid);
  if (!result.database) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Database"
        title={result.database.name}
        description={`${humanize(String(result.database.database_type ?? result.database.type ?? "database"))} · managed by Space with backups and private networking`}
      />
      {!result.ok ? <ErrorNotice message={result.error} className="mb-5" /> : null}
      <DatabaseDetail database={result.database} envs={result.envs} />
    </div>
  );
}
