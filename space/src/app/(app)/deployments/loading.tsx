import { DeploymentsSkeleton } from "@/components/app/deployments-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function DeploymentsLoading() {
  return (
    <div>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-3 w-20 rounded-md" />
          <Skeleton className="h-8 w-52 rounded-lg" />
          <Skeleton className="h-3.5 w-80 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>
      <DeploymentsSkeleton />
    </div>
  );
}
