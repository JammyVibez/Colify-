import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div>
      <Skeleton className="mb-4 h-[300px] rounded-2xl sm:mb-5 sm:h-[188px] sm:rounded-3xl" />
      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-[72px] rounded-2xl sm:h-[60px]" />
        ))}
      </div>
      <Skeleton className="mb-7 h-[176px] rounded-2xl sm:h-[148px]" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-2xl sm:h-[140px]" />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[260px] rounded-2xl lg:col-span-2 lg:h-[300px]" />
        <Skeleton className="h-[260px] rounded-2xl lg:h-[300px]" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[240px] rounded-2xl lg:col-span-2 lg:h-[260px]" />
        <Skeleton className="h-[240px] rounded-2xl lg:h-[260px]" />
      </div>
    </div>
  );
}
