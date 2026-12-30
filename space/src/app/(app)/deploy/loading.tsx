import { Skeleton } from "@/components/ui/skeleton";

export default function DeployLoading() {
  return (
    <div>
      <div className="mb-7 space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-[380px] rounded-2xl" />
          <Skeleton className="h-[240px] rounded-2xl" />
        </div>
        <Skeleton className="h-[560px] rounded-2xl" />
      </div>
    </div>
  );
}
