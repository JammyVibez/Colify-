import { getProjects, getServers, getServiceTemplates, getServices } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ServicesCatalog } from "@/components/app/services-catalog";
import { ErrorNotice } from "@/components/app/error-notice";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const [servicesRes, templatesRes, projectsRes, serversRes] = await Promise.all([
    getServices(),
    getServiceTemplates(),
    getProjects(),
    getServers(),
  ]);

  const error = servicesRes.error ?? templatesRes.error ?? projectsRes.error ?? serversRes.error ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Services"
        description="Databases, caches, queues, and full stacks from 370+ templates. One click to production."
      />
      {error ? <ErrorNotice message={error} className="mb-5" /> : null}
      <ServicesCatalog
        services={servicesRes.data}
        catalog={templatesRes.catalog}
        projects={projectsRes.data}
        servers={serversRes.data}
      />
    </div>
  );
}
