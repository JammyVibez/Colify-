import { getSpeedOverview } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { SpeedOverviewView } from "@/components/app/speed-overview";
import { ErrorNotice } from "@/components/app/error-notice";

export const metadata = { title: "Speed Insights" };

export default async function SpeedInsightsPage() {
  const { data, ok, error } = await getSpeedOverview();

  return (
    <div>
      <PageHeader
        eyebrow="Observability"
        title="Speed Insights"
        description="Real response timings from the Space edge to every production domain."
      />
      {!ok && <ErrorNotice message={error} className="mb-5" />}
      {data ? (
        <SpeedOverviewView initial={data} />
      ) : (
        <ErrorNotice message={error ?? "Speed Insights are unavailable right now."} />
      )}
    </div>
  );
}
