import { Activity, CloudDownload, DollarSign, ShieldCheck } from "lucide-react";
import { getAlerts, getCost } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ErrorNotice } from "@/components/app/error-notice";
import { CostPanel } from "@/components/app/cost-panel";
import { AlertsView } from "@/components/app/alerts-view";
import { MigrationWizard } from "@/components/app/migration-wizard";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const metadata = { title: "Operations" };
export const dynamic = "force-dynamic";

export default async function OperationsPage() {
  const [cost, alerts] = await Promise.all([getCost(), getAlerts()]);

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Operations"
        description="Cost, alerts, and migration in one place. No hidden fees, no mystery failures."
        actions={
          <>
            <Badge variant="outline" className="gap-1.5">
              <Activity className="size-3" />
              Live monitoring
            </Badge>
            <Badge variant="primary" className="gap-1.5">
              <ShieldCheck className="size-3" />
              Spend guard
            </Badge>
          </>
        }
      />

      {!cost.ok && cost.error ? <ErrorNotice message={cost.error} className="mb-5" /> : null}

      <Tabs defaultValue="cost">
        <TabsList>
          <TabsTrigger value="cost">
            <DollarSign />
            Cost
          </TabsTrigger>
          <TabsTrigger value="alerts">
            <Activity />
            Alerts
          </TabsTrigger>
          <TabsTrigger value="migrate">
            <CloudDownload />
            Migrate
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cost">
          <CostPanel initial={cost.cost} canEdit />
        </TabsContent>
        <TabsContent value="alerts">
          {alerts.ok ? <AlertsView initial={alerts.alerts} /> : <ErrorNotice message={alerts.error ?? "Alerts are unavailable."} />}
        </TabsContent>
        <TabsContent value="migrate">
          <MigrationWizard />
        </TabsContent>
      </Tabs>
    </div>
  );
}
