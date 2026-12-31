import { getProjects, getServers, getServiceTemplates, getServices } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ServicesCatalog } from "@/components/app/services-catalog";
import { ErrorNotice } from "@/components/app/error-notice";
import { SummaryStrip } from "@/components/app/summary-strip";
import { resourceState } from "@/lib/status";
import { Boxes, CircleCheckBig, Layers, Sparkles } from "lucide-react";

export const metadata = { title: "Services" };

export default async function ServicesPage() {
  const [servicesRes, templatesRes, projectsRes, serversRes] = await Promise.all([
    getServices(),
    getServiceTemplates(),
    getProjects(),
    getServers(),
  ]);

  const error = servicesRes.error ?? templatesRes.error ?? projectsRes.error ?? serversRes.error ?? null;
  const running = servicesRes.data.filter((service) => resourceState(service.status) === "running").length;
  const templates = templatesRes.catalog?.total ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Resources"
        title="Services"
        description="Databases, caches, queues, and full stacks from 370+ templates. One click to production."
      />
      <SummaryStrip
        items={[
          { label: "Services", value: servicesRes.data.length, detail: "in this workspace", icon: Layers },
          { label: "Running", value: running, detail: "healthy now", icon: CircleCheckBig, tone: "success" },
          { label: "Templates", value: templates, detail: "one-click stacks", icon: Boxes },
          { label: "Deploy", value: "One click", detail: "no YAML required", icon: Sparkles },
        ]}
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
