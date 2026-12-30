import { getPlan } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { AssistantView } from "@/components/app/assistant-view";
import { ErrorNotice } from "@/components/app/error-notice";

export const metadata = { title: "AI assistant" };
export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const { plan, error } = await getPlan();

  return (
    <div>
      <PageHeader
        eyebrow="Pro"
        title="AI assistant"
        description="Ask Space to deploy a repository, redeploy an app, or show status."
      />
      {plan ? <AssistantView plan={plan.plan} /> : <ErrorNotice message={error} />}
    </div>
  );
}
