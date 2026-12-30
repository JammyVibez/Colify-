import { getPlan } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { BillingView } from "@/components/app/billing-view";

export const metadata = { title: "Billing" };
export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const { plan, error } = await getPlan();

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Billing"
        description="Your plan, usage, and limits. Plan changes are handled by the Space team."
      />
      <BillingView data={plan} error={error} />
    </div>
  );
}
