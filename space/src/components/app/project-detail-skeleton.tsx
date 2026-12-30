import { Skeleton } from "@/components/ui/skeleton";

export function ProjectResourcesSkeleton() {
  return (
    <>
      <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="rounded-2xl border border-border bg-card p-3 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <Skeleton className="hidden size-9 rounded-xl sm:block" />
              <div className="w-full space-y-2">
                <Skeleton className="h-5 w-8 rounded-md" />
                <Skeleton className="h-2.5 w-16 max-w-full rounded-md" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border/70 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 rounded-lg" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-24 rounded-md" />
                  <Skeleton className="h-2.5 w-32 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="divide-y divide-border/60 p-2">
              {Array.from({ length: 3 }).map((_, row) => (
                <div key={row} className="flex items-center gap-3 px-3 py-3">
                  <Skeleton className="size-9 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-36 max-w-[50%] rounded-md" />
                    <Skeleton className="h-2.5 w-52 max-w-[70%] rounded-md" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function ProjectDetailSkeleton() {
  return (
    <div>
      <Skeleton className="mb-4 h-8 w-28 rounded-lg" />

      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-3 w-16 rounded-md" />
          <Skeleton className="h-8 w-56 max-w-full rounded-lg" />
          <Skeleton className="h-3.5 w-80 max-w-full rounded-md" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-32 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
      </div>

      <ProjectResourcesSkeleton />
    </div>
  );
}
